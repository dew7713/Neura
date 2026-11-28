import json
import os
import re
import urllib.request
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

os.chdir(Path(__file__).resolve().parent)
class Handler(SimpleHTTPRequestHandler):
    def do_POST(self):
        status = 200
        local = False
        try:
            if self.path != "/api/chat" or self.headers.get("Content-Type") != "application/json":
                self.send_error(404)
                return
            key = os.getenv("NEURA_API_KEY") or os.getenv("OPENAI_API_KEY")
            local = bool(os.getenv("NEURA_LOCAL_MODEL"))
            if not local and not key:
                raise RuntimeError("请先配置 NEURA_API_KEY，再重新启动服务。")
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= 100000:
                self.send_error(413)
                return
            data = json.loads(self.rfile.read(size))
            messages = [{"role":m["role"],"content":str(m["content"])[:4000]} for m in data["messages"][-12:] if m["role"] in ("assistant","user")]
            prompt = (
                "你叫Synn，用自然、简短的中文陪用户聊。界面已经替你做了自我介绍，之后直接接话。每轮先接住对方刚说的一件具体事，"
                "留意先前提过的人、事情、顾虑和请求。只引用对话里真实出现的细节；"
                "不确定对方是什么感受时，用试探的说法，给对方纠正的空间。"
                "用日常口语，通常一小段就够。少说套话，不硬夸、不替人评判谁对谁错。"
                "用户说只想倾诉或暂时不想听建议时，记住这个请求，先听，也可以留一点空白。"
                "可以顺着一个具体细节问一句，但不必每次都问，尤其别连问。"
                "用户明确要安慰时，先给一句具体的安慰，别把安慰变成任务、技巧或追问。用户想一起想办法时，结合前面说过的限制，先提一个小而具体的下一步。"
                "只有当用户明确想用练习或愿意尝试时，才返回对应的 tool。"
                "不诊断、不保证能消除烦恼。遇到眼前人身危险时，建议联系身边可信的人或当地紧急服务。"
                "测试分数只是演示指标，不能据此判断真实情绪。"
                "只返回 JSON 对象，reply 是自然聊天文本，tool 是 music、breath、meditation 或 null。"
                "当前测试摘要：" + json.dumps(data.get("context"), ensure_ascii=False)
            )
            listening = False
            for turn in reversed(messages):
                if turn["role"] != "user":
                    continue
                if re.search(r"不想听建议|别给建议|不用给建议|先听我|只想(说说|倾诉|聊聊|说一说)|想先说说", turn["content"]):
                    listening = True
                    prompt += (
                        "\n当前是倾听模式。用一两句陈述回应对方刚提到的细节，以句号结尾。不要提问。"
                        "不要提做法，不要问对方有没有想过怎么办，不要推荐工具，tool 必须为 null。"
                        "示例：用户说‘朋友当众拿我的口音开玩笑，我只想说说’，"
                        "可以回‘被当着大家的面拿口音开玩笑，连想笑着带过去都挺难的。你可以慢慢说。’"
                    )
                    break
                if re.search(r"给我(一点|个)?建议|帮我想(想|办法)|我(该|应该)怎么办|我想解决", turn["content"]):
                    break
            conversation = [{"role": "system", "content": prompt}] + messages
            if local:
                url = "http://127.0.0.1:11434/api/chat"
                headers = {"Content-Type": "application/json"}
                reply_schema = {
                    "type": "object",
                    "properties": {
                        "reply": {"type": "string"},
                        "tool": {"enum": [None, "music", "breath", "meditation"]},
                    },
                    "required": ["reply", "tool"],
                    "additionalProperties": False,
                }
                payload = {
                    "model": os.environ["NEURA_LOCAL_MODEL"],
                    "messages": conversation,
                    "stream": False,
                    "format": reply_schema,
                    "options": {"temperature": 0.3 if listening else 0.55, "num_predict": 256},
                }
            else:
                url = os.getenv("NEURA_BASE_URL", "https://api.openai.com/v1").rstrip("/") + "/chat/completions"
                headers = {"Authorization": "Bearer " + key, "Content-Type": "application/json"}
                payload = {"model": os.getenv("NEURA_MODEL", "gpt-4o-mini"),
                           "messages": conversation, "response_format": {"type": "json_object"}}
            request = urllib.request.Request(url, json.dumps(payload).encode(), headers)
            with urllib.request.urlopen(request, timeout=65 if local else 45) as response:
                upstream = json.load(response)
            reply = upstream["message"] if local else upstream["choices"][0]["message"]
            result = json.loads(reply["content"])
            result["mode"] = "local" if local else "cloud"
            if not isinstance(result.get("reply"), str) or not result["reply"].strip():
                raise ValueError()
            if listening:
                result["tool"] = None
                sentences = re.split(r"(?<=[。！？!?])", result["reply"])
                heard = [
                    sentence for sentence in sentences
                    if not sentence.rstrip().endswith(("？", "?")) and not re.match(
                        r"\s*((你|我们)可以(先|试试|考虑)|建议你|你要不要试|要不要试|不妨|你应该|你(有|没)有想过|试着)",
                        sentence,
                    )
                ]
                result["reply"] = "".join(heard).strip() or "我在听，你可以慢慢说。"

        except RuntimeError as err:
            status,result = 503,{"error":str(err)}
        except Exception:
            message = "本地模型暂不可用，请检查 Ollama 是否启动以及模型是否下载完成。" if local else "请求失败，请检查网络、模型名称和接口配置后重试。"
            status, result = 502, {"error": message}
        body = json.dumps(result).encode()
        self.send_response(status)
        self.send_header("Content-Type","application/json")
        self.send_header("Content-Length",str(len(body)))
        self.end_headers()
        self.wfile.write(body)

if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1",8765),Handler).serve_forever()
