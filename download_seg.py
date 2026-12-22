import os, sys, time, requests
from concurrent.futures import ThreadPoolExecutor, as_completed

URL = "https://drive.google.com/uc?export=download&id=1qfTFwtPhWKOSNxYZertgHWhGVS0XvPmx"
TOTAL = 24985291
CHUNK = 1024 * 1024
OUT = os.path.join(os.path.dirname(__file__), "book.pdf")
PARTS = os.path.join(os.path.dirname(__file__), "parts")
os.makedirs(PARTS, exist_ok=True)
HEADERS = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36"}


def fetch(i):
    start = i * CHUNK
    end = min(TOTAL - 1, start + CHUNK - 1)
    need = end - start + 1
    path = os.path.join(PARTS, f"{i:03d}.bin")
    if os.path.exists(path) and os.path.getsize(path) == need:
        return i, need
    for attempt in range(20):
        try:
            r = requests.get(URL, headers={**HEADERS, "Range": f"bytes={start}-{end}"}, timeout=(30, 180))
            if r.status_code == 206 and len(r.content) == need:
                with open(path, "wb") as f:
                    f.write(r.content)
                return i, need
            print(f"chunk {i} attempt {attempt}: status {r.status_code} len {len(r.content)}/{need}", flush=True)
        except Exception as e:
            print(f"chunk {i} attempt {attempt}: {e}", flush=True)
        time.sleep(2 + attempt)
    raise RuntimeError(f"chunk {i} failed")


def main():
    n = (TOTAL + CHUNK - 1) // CHUNK
    t0 = time.time()
    done = 0
    with ThreadPoolExecutor(max_workers=8) as ex:
        futs = [ex.submit(fetch, i) for i in range(n)]
        for fut in as_completed(futs):
            i, size = fut.result()
            done += 1
            print(f"[{done}/{n}] chunk {i} ok in {time.time()-t0:.1f}s", flush=True)
    with open(OUT, "wb") as out:
        for i in range(n):
            with open(os.path.join(PARTS, f"{i:03d}.bin"), "rb") as f:
                out.write(f.read())
    print("DONE", os.path.getsize(OUT), "bytes in", round(time.time() - t0, 1), "s", flush=True)


if __name__ == "__main__":
    main()
