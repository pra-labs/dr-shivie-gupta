"""SDXL plate generator for a free Colab T4.

Usage (local, or uploaded to Colab and run with `colab exec -f`):
    python gen_plates.py [plate-prompts.json] [out_dir]

Without arguments, reads env PLATES_PROMPTS (default plate-prompts.json) and PLATES_OUT (default plates).

Input JSON:
    { "style": str, "negative": str, "prompts": [str, ...], "seedBase": int,
      "width": 768, "height": 1344, "steps": 28, "guidance": 6.5 }

Output: <out_dir>/plate-NN.png at exactly 1080x1920 (LANCZOS resize + center crop-to-fill).
Final stdout line: {"plates": N, "out_dir": "..."}
"""

import os
import subprocess
import sys

os.environ.setdefault("HF_HUB_DISABLE_PROGRESS_BARS", "1")
os.environ.setdefault("PYTORCH_CUDA_ALLOC_CONF", "expandable_segments:True")

MODEL_ID = "stabilityai/stable-diffusion-xl-base-1.0"
TARGET_W, TARGET_H = 1080, 1920


def ensure_deps():
    try:
        import diffusers  # noqa: F401
        import transformers  # noqa: F401
        import accelerate  # noqa: F401
        import safetensors  # noqa: F401
    except ImportError:
        subprocess.check_call(
            [sys.executable, "-m", "pip", "install", "-q",
             "diffusers", "transformers", "accelerate", "safetensors"]
        )


def fill_to_target(img):
    from PIL import Image

    src_w, src_h = img.size
    scale = max(TARGET_W / src_w, TARGET_H / src_h)
    new_w = max(TARGET_W, round(src_w * scale))
    new_h = max(TARGET_H, round(src_h * scale))
    img = img.resize((new_w, new_h), Image.LANCZOS)
    left = (new_w - TARGET_W) // 2
    top = (new_h - TARGET_H) // 2
    return img.crop((left, top, left + TARGET_W, top + TARGET_H))


def _heartbeat(interval=5):
    """Colab's exec client aborts after 30s of kernel silence; model download/load is silent."""
    import threading
    import time

    def beat():
        n = 0
        while True:
            time.sleep(interval)
            n += interval
            print(f"[plates] working… {n}s", flush=True)

    threading.Thread(target=beat, daemon=True).start()


def main():
    import json

    # argv wins; otherwise env (used by the Colab path, where `colab exec` takes no args).
    # Inside a Jupyter kernel (colab exec) argv is ['…', '-f', '<kernel.json>']: ignore flag-style args.
    args = [a for a in sys.argv[1:] if not a.startswith("-") and not a.endswith(".json") or a.endswith("plate-prompts.json")]
    prompts_path = args[0] if len(args) > 0 else os.environ.get("PLATES_PROMPTS", "plate-prompts.json")
    out_dir = args[1] if len(args) > 1 else os.environ.get("PLATES_OUT", "")

    # Embedded config (CFG_JSON prepended by the launcher) wins: Colab uploads are not visible to the exec kernel.
    embedded = globals().get("CFG_JSON")
    if embedded is None and not os.path.exists(prompts_path):
        raise FileNotFoundError(f"{prompts_path} not found; cwd={os.getcwd()} (no CFG_JSON embedded)")
    if not out_dir:
        out_dir = "plates"
    print(f"[plates] out_dir={os.path.abspath(out_dir)} embedded={embedded is not None}", flush=True)

    _heartbeat()
    ensure_deps()

    import torch
    from diffusers import DiffusionPipeline

    if embedded is not None:
        cfg = json.loads(embedded)
    else:
        with open(prompts_path, "r", encoding="utf-8") as fh:
            cfg = json.load(fh)

    style = cfg["style"]
    negative = cfg["negative"]
    prompts = cfg["prompts"]
    seed_base = int(cfg["seedBase"])
    width = int(cfg.get("width", 768))
    height = int(cfg.get("height", 1344))
    steps = int(cfg.get("steps", 28))
    guidance = float(cfg.get("guidance", 6.5))

    if not prompts:
        raise SystemExit("no prompts in input")

    os.makedirs(out_dir, exist_ok=True)

    if not torch.cuda.is_available():
        raise SystemExit("CUDA not available; run on a GPU runtime (colab --gpu T4)")

    pipe = DiffusionPipeline.from_pretrained(
        MODEL_ID,
        torch_dtype=torch.float16,
        variant="fp16",
        use_safetensors=True,
    )
    pipe.to("cuda")  # no model CPU offload: T4 16GB fits SDXL fp16
    pipe.vae.enable_tiling()
    pipe.set_progress_bar_config(disable=True)

    def render(prompt, seed):
        generator = torch.Generator("cuda").manual_seed(seed)
        result = pipe(
            prompt=f"{prompt}, {style}",
            negative_prompt=negative,
            width=width,
            height=height,
            num_inference_steps=steps,
            guidance_scale=guidance,
            generator=generator,
        )
        return result.images[0]

    count = 0
    for i, prompt in enumerate(prompts):
        seed = seed_base + i
        out_path = os.path.join(out_dir, f"plate-{i:02d}.png")
        try:
            img = render(prompt, seed)
        except Exception as exc:  # noqa: BLE001
            print(f"plate {i:02d} failed (seed {seed}): {exc!r}; retrying with seed {seed + 1000}", flush=True)
            torch.cuda.empty_cache()
            try:
                img = render(prompt, seed + 1000)
            except Exception as exc2:  # noqa: BLE001
                print(f"plate {i:02d} retry failed: {exc2!r}", flush=True)
                raise

        final_img = fill_to_target(img)
        final_img.save(out_path, format="PNG")
        # Colab's file download API cannot see the kernel filesystem: also stream the plate through stdout
        # (JPEG q92, base64 on one line) so the launcher can recover it from the run log.
        import base64
        import io
        buf = io.BytesIO()
        final_img.convert("RGB").save(buf, format="JPEG", quality=92, optimize=True)
        print("PLATE_JPG_B64|%d|%s" % (i, base64.b64encode(buf.getvalue()).decode("ascii")), flush=True)
        count += 1
        print(f"plate {i + 1}/{len(prompts)} done -> {os.path.basename(out_path)}", flush=True)
        del img
        torch.cuda.empty_cache()

    print(json.dumps({"plates": count, "out_dir": out_dir}), flush=True)


if __name__ == "__main__":
    main()
