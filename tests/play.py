"""Run with python tests/play.py [Vite dev URL] using Playwright and Chromium."""
import shutil
import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    page = browser.new_page(viewport={"width": 1368, "height": 810})
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" or "missing texture" in m.text.lower() else None)
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.goto(sys.argv[1] if len(sys.argv)>1 else "http://localhost:5173")
    page.wait_for_selector("#life img")
    evaluate = page.evaluate
    wait = page.wait_for_function
    press = page.keyboard.press
    page.set_default_timeout(7000)
    evaluate("""async()=>{
      const {game}=await import(document.querySelector('script[src*=main]').src)
      window.scene=game.scene.scenes[0]
      window.hero=scene.players[0]
    }""")
    def sample():
        return evaluate("""async()=>{
          const start=performance.now(), frame=scene.game.loop.frame
          await new Promise(resolve=>setTimeout(resolve,4000))
          return (scene.game.loop.frame-frame)*1000/(performance.now()-start)
        }""")
    day = sample()
    page.mouse.click(684-98*3,405+30*3)
    wait("hero.wood===3",timeout=8000)
    assert evaluate("hero.stack.filter(a=>a.visible).length===3")
    page.keyboard.down("w")
    wait("hero.y<12")
    page.keyboard.up("w")
    page.keyboard.down("d")
    wait("hero.x>85")
    page.keyboard.up("d")
    page.keyboard.down("w")
    wait("hero.y<-10")
    page.keyboard.up("w")
    press("e")
    wait("scene.queue===3")
    wait("scene.boards===6", timeout=10000)
    page.keyboard.down("s")
    wait("hero.y>33")
    page.keyboard.up("s")
    press("e")
    wait("scene.coins===39")
    press("4")
    page.locator("#dialog button").filter(has_text="Lumberjack").click()
    press("Escape")
    wait("scene.workers.length===1 && scene.storage>=3",timeout=15000)
    press("p")
    page.keyboard.down("ArrowLeft")
    wait("scene.players[1].x<hero.x")
    page.keyboard.up("ArrowLeft")
    press("5")
    page.wait_for_selector("#dialog canvas")
    press("Escape")
    evaluate("scene.clock=79")
    wait("scene.enemies.some(e=>e.stalker)")
    press("3")
    night = sample()
    evaluate("scene.clock=119.9")
    wait("scene.day===2")
    assert evaluate("!scene.enemies.some(e=>e.stalker)")
    page.set_viewport_size({"width":1024,"height":650})
    wait("scene.scale.width===342")
    assert evaluate("scene.children.list.every(o=>o.texture?.key!=='__MISSING')")
    assert not errors, errors
    print(f"Harvest, mill, sale, worker, co-op, night, dawn, resize OK. Day {day:.1f} FPS, night {night:.1f} FPS")
    browser.close()
