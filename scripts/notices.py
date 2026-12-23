"""Offline build gate. Use --refresh with curl only for a reviewed renderer change."""
from pathlib import Path
from hashlib import sha256, sha512
from base64 import b64encode
import sys, json, subprocess, io, tarfile

base = Path("node_modules/maplibre-gl")
version = json.loads((base/"package.json").read_bytes())["version"]
name = "Map-notices.txt"
lock_url = f"https://raw.githubusercontent.com/maplibre/maplibre-gl-js/v{version}/package-lock.json"

def get(url):
    return subprocess.check_output(["curl","-fsSL","--retry","2",url])

def inventory():
    packages = set()
    for f in ["maplibre-gl.mjs","maplibre-gl-worker.mjs"]:
        sources = json.loads((base/"dist"/(f+".map")).read_bytes())["sources"]
        for src in sources:
            if "node_modules/" in src:
                path = src.split("node_modules/")[-1].split("/")
                packages.add("/".join(path[:2 if path[0].startswith("@") else 1]))
    return sorted(packages)

def regenerate():
    # Use the renderer release lock, which can differ from the app's lock.
    lock = json.loads(get(lock_url))["packages"]
    assert lock[""]["version"] == version
    notices = ["MapLibre GL JS " + version + " • main and worker dependency notices",
               "Renderer license in MapLibre-LICENSE.txt",lock_url]
    for pkg in inventory():
        p = lock["node_modules/"+pkg]
        assert p["resolved"].startswith("https://registry.npmjs.org/")
        data = get(p["resolved"])
        assert "sha512-"+b64encode(sha512(data).digest()).decode() == p["integrity"]
        with tarfile.open(fileobj=io.BytesIO(data),mode="r:gz") as tar:
            items = [f for f in tar.getnames() if f.lower() in
                     {"package/license","package/license.md","package/license.txt","package/notice","package/notice.txt"}]
            if pkg=="murmurhash-js":
                text=tar.extractfile("package/README.md").read().decode().split("## License (MIT)")[1]
            else:
                assert items,pkg
                text="\n".join(tar.extractfile(f).read().decode() for f in sorted(items))
            print(pkg,p["version"],items,flush=True)
            notices.extend(["\n--- "+pkg+" "+p["version"]+" ---",p["resolved"],text.strip()])
    (Path("public")/name).write_text("\n".join(line.rstrip() for line in "\n".join(notices).splitlines())+"\n")

def check(root):
    content=(root/name).read_bytes()
    assert sha256(content).hexdigest()==APPROVED, "Review renderer notice changes"
    assert (root/"MapLibre-LICENSE.txt").read_bytes()==(base/"LICENSE.txt").read_bytes()
    assert content.startswith(("MapLibre GL JS "+version+" ").encode())
    for pkg in inventory():
        assert ("\n--- "+pkg+" ").encode() in content,pkg
    worker,= (root/"assets").glob("maplibre-gl-worker-*.mjs")
    assert worker.read_bytes()==(base/"dist/maplibre-gl-worker.mjs").read_bytes()
    for page in ["index.html","explore.html"]:
        assert name in (root/page).read_text()
    print("MapLibre",version,len(inventory()),"embedded package notices")

APPROVED="94a0ccd86b7822dab997f2ba88185a85217483e8acc7872ccdc7193309e16165"
if __name__=="__main__":
    if sys.argv[1]=="--refresh":regenerate()
    else:check(Path(sys.argv[1]))
