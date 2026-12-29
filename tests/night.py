"""Verify night trade and the stalker with real keyboard input in Chromium."""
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
    evaluate = page.evaluate
    wait = page.wait_for_function
    press = page.keyboard.press
    evaluate("""async () => {
      const {game} = await import(document.querySelector('script[src*=main]').src)
      window.scene = game.scene.scenes[0]
      window.hero = scene.players[0]
    }""")

    evaluate("hero.x=109; hero.y=96; hero.wood=9")
    press("e")
    wait("scene.buildings.shop===1 && scene.buyers.length===1 && scene.buyers[0].step===3")
    evaluate("window.customer=scene.buyers[0]; window.daySales=scene.sold; scene.clock=77.99")
    wait("scene.night && customer.step<=0")
    evaluate("hero.wood=6; scene.boards=6")
    press("e")
    wait("scene.counter.log===6 && scene.counter.plank===6")
    wait("!customer.pic.active && scene.buyers.length===0")
    assert evaluate("scene.sold===daySales && scene.counter.log===6 && scene.counter.plank===6")

    # Put an existing tree behind solid cover and put the monster on the other side.
    evaluate("""() => {
      window.stalker=scene.enemies.find(e=>e.stalker)
      window.tree=scene.trees.find(t=>t.x===-53 && t.y===61)
      scene.obstacles.push({x:-36,y:91,half:4,depth:63,solid:true})
      Object.assign(stalker,{x:34,y:61})
      Object.assign(stalker.brain,{phase:'search',lastKnown:undefined,lastSeen:-Infinity,route:[],nextRoute:0})
      Object.assign(hero,{x:-64,y:61,ifr:100,cd:0,gear:0})
      scene.fuel=0;scene.raid=999
    }""")
    wait("stalker.pic.texture.key.startsWith('stalker-') && stalker.pic.displayHeight>=1.6*hero.pic.displayHeight")
    press("Space")
    wait("tree.hp===2 && stalker.brain.phase==='search' && stalker.brain.lastKnown?.x===tree.x")
    page.keyboard.down("a")
    wait("hero.x < -90")
    page.keyboard.up("a")
    assert evaluate("stalker.brain.lastKnown.x===tree.x")
    wait("stalker.x < -39", timeout=10000)
    assert evaluate("stalker.hp===stalker.max")

    evaluate("""() => {
      Object.assign(hero,{x:5,y:-66,ifr:0,hp:5,cd:0})
      Object.assign(stalker,{x:5,y:-88})
      Object.assign(stalker.brain,{phase:'chase',lastKnown:undefined,route:[],nextRoute:0})
    }""")
    wait("stalker.brain.phase==='windup'")
    # Restore the camp's light while the attack is being prepared.
    evaluate("scene.fuel=90")
    wait("stalker.brain.phase==='retreat' && stalker.y < -102")
    assert evaluate("hero.hp===5 && stalker.hp===stalker.max")
    evaluate("scene.clock=120")
    wait("!scene.night && !scene.enemies.includes(stalker)")
    wait("scene.buyers.some(b=>b!==customer && b.step>0)")
    wait("scene.sold>daySales && (scene.counter.log<6 || scene.counter.plank<6)", timeout=13000)
    assert not errors, errors
    print("Night: buyers walk out, goods stay, morning trade restarts. Stalker: original large sprite, hears chopping through cover, follows the remembered trail, breaks off its attack in camp light. No browser errors.")
    browser.close()
