from pathlib import Path
import webbrowser
import uvicorn

root = Path(__file__).resolve().parent

class LocalServer(uvicorn.Server):
    async def startup(self, sockets=None):
        await super().startup(sockets)
        if self.started:
            print("Mantenha esta janela aberta. Use Ctrl+C para encerrar.")
            webbrowser.open((root / "index.html").as_uri())

if __name__ == "__main__":
    import sys
    sys.path.insert(0, str(root / "backend"))
    LocalServer(uvicorn.Config("main:app", host="127.0.0.1", port=8000)).run()
