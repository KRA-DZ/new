"""Playwright regression for installments, personal equipment and working gates."""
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
    page.goto(sys.argv[1] if len(sys.argv) > 1 else "http://localhost:5173")
    page.wait_for_selector("#life img", timeout=75000)
    js, wait, press = page.evaluate, page.wait_for_function, page.keyboard.press
    js("""async () => {
      const {game} = await import(document.querySelector('script[src*=main]').src)
      window.scene = game.scene.scenes[0]
      window.hero = scene.players[0]
    }""")

    def approach(x, y, actor="hero"):
        js(f"Object.assign({actor},{{x:{x},y:{y}}}); scene.goal=undefined")
        page.wait_for_timeout(100)

    def travel(key, goal):
        page.keyboard.down(key)
        try:
            wait(goal, timeout=8000)
        except Exception:
            print(key, goal, js("[hero.x,hero.y,scene.room,scene.page]"), errors)
            raise
        finally:
            page.keyboard.up(key)

    approach(4, 91)
    js("hero.wood=5")
    press("e")
    wait("""scene.contributions.walls.wood===5 && scene.contributions.walls.gold===8 &&
       scene.plots.get('walls').building.texture.key==='scaffold' && scene.buildings.walls===0""")
    press("e")
    assert js("scene.coins===12 && hero.wood===0 && scene.contributions.walls.wood===5")
    travel("s", "hero.y>140")
    travel("w", "hero.y<104")
    js("hero.wood=10")
    press("e")
    wait("scene.buildings.walls===1 && !scene.contributions.walls")
    assert js("hero.wood===3 && scene.coins===12")
    for x,y,key,condition,back,return_condition in [
        (0, 94, "s", "hero.y>134", "w", "hero.y<108"),
        (0, -75, "w", "hero.y < -122", "s", "hero.y > -83"),
        (139, 14, "d", "hero.x>181", "a", "hero.x<143"),
        (-139, 14, "a", "hero.x < -182", "d", "hero.x > -143"),
    ]:
        approach(x,y)
        travel(key,condition)
        travel(back,return_condition)
    approach(0,83)
    wait("scene.fence.sections.filter(s=>s.gate).every(s=>!s.open && s.wall.solid)")
    js("""() => {
      window.gate=scene.fence.sections.find(s=>s.gate&&s.y===122)
      window.span=scene.fence.sections.find(s=>!s.gate&&s.y===122&&s.x<0)
      scene.fuel=0
      scene.spawn(0,130,'dead')
      window.zombie=scene.enemies.at(-1)
    }""")
    wait("gate.hp<gate.max")
    assert js("zombie.y>=122 && span.hp===span.max")
    js("scene.kill(zombie); span.hp=0;scene.refreshSection(span);scene.boards=4")
    approach(-63,134)
    press("e")
    wait("span.hp===3 && span.wall.solid")
    assert js("gate.hp<gate.max && scene.boards===3")
    approach(0,140)
    press("e")
    wait("gate.hp===gate.max && scene.boards===2")
    approach(0,153)
    wait("!gate.open && gate.wall.solid")
    print("All four gates open on approach and close; zombies damage one section; repair is local")

    approach(-106, 0)
    js("hero.wood=4; scene.coins=30")
    press("e")
    wait("scene.contributions.house.wood===4")
    press("p")
    wait("scene.players.length===2")
    js("window.partner=scene.players[1];partner.wood=8")
    approach(-100,0,"partner")
    press("l")
    wait("scene.buildings.house===1 && !scene.contributions.house")
    approach(-106,-10)
    press("e")
    wait("scene.room==='house'")
    js("scene.boards=20;scene.coins=25")
    approach(3112,-13)
    press("e")
    wait("hero.equipment.axe===1")
    approach(3058,-16)
    press("e")
    wait("hero.equipment.bag===1")
    approach(3006,38,"partner")
    press("l")
    wait("partner.equipment.lantern===1")
    press("9")
    assert js("partner.gear===2 && hero.gear===0")
    assert js("hero.equipment.lantern===0 && partner.equipment.axe===0 && partner.equipment.bag===0 && scene.coins===11 && scene.boards===11")
    js("scene.boards=0")
    press("l")
    assert js("partner.equipment.lantern===1 && scene.coins===11")
    assert not errors, errors
    print("Shared construction installments and separate axe, bag and lantern upgrades OK. No browser errors.")
    browser.close()
