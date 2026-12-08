"""favicon.ico (16, 32, 48) from the rendered PNGs. Run after render.mjs."""
import os; from PIL import Image
I=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","assets","icons")
ims=[Image.open(os.path.join(I,f"favicon-{s}.png")).convert("RGBA") for s in (16,32,48)]
ims[2].save(os.path.join(I,"favicon.ico"),sizes=[(16,16),(32,32),(48,48)],append_images=ims[:2])
print("ico")
