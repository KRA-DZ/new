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
    page.wait_for_selector("#life img", timeout=75000)
    evaluate = page.evaluate
    wait = page.wait_for_function
    press = page.keyboard.press
    evaluate("""async()=>{
      const {game}=await import(document.querySelector('script[src*=main]').src)
      window.scene=game.scene.scenes[0]
      window.hero=scene.players[0]
      window.world=await import('/src/world.ts')
    }""")
    def approach(x, y):
        evaluate(f"hero.x={x};hero.y={y};scene.goal=undefined;hero.ifr=100")
        page.wait_for_timeout(120)
    def travel(key, condition, timeout=8000):
        page.keyboard.down(key)
        try:
            wait(condition,timeout=timeout)
        except Exception:
            print(key, condition, evaluate("[hero.x, hero.y,hero.hp,scene.location.name,scene.clock,scene.page,scene.room]"),errors)
            raise
        finally:
            page.keyboard.up(key)
    assert evaluate("scene.location.id===12 && scene.terrain.length===25 && scene.terrain.filter(p=>p.displayList).length===1")
    problematic=evaluate("""()=>{
      const failed=[]
      for(const cell of world.locations){
        const {id,x,roadY,top,bottom,left,right,col,row}=cell
        const gates=[
          ...(row>0?[[x,top+9]]:[]),...(row<4?[[x,bottom-9]]:[]),
          ...(col>0?[[left+9,roadY]]:[]),...(col<4?[[right-9,roadY]]:[]),
        ]
        const [u,v]=gates[0]
        const queue=[[u,v]],seen=new Set()
        const rects=scene.obstacles.filter(a=>a.solid&&a.x+a.half>left&&a.x-a.half<right&&a.y>top&&a.y-a.depth<bottom)
        for(let i=0;i<queue.length;i++){
          const [x,y]=queue[i]
          for(const [dx,dy] of [[8,0],[-8,0],[0,8],[0,-8]]){
            const nx=x+dx,ny=y+dy,code=(nx+1600)*3000+ny+1300
            if(nx<left+3 || nx>right-3 || ny<top+3 || ny>bottom-3 || seen.has(code) ||
                world.wet(nx,ny)||rects.some(a=>world.overlaps(a,nx,ny)))continue
            seen.add(code);queue.push([nx,ny])
          }
        }
        gates.forEach(([gx,gy])=>{if(!queue.some(([x,y])=>Math.hypot(x-gx,y-gy)<14))failed.push([id,cell.name,gx,gy])})
      }
      return failed
    }""")
    assert not problematic, problematic
    print("All 25 rooms have connected gates")
    evaluate("hero.wood=7;scene.scrap=3;scene.tools=2")
    # Walk the north and south gates without relying on pointer movement.
    travel("d","hero.x>=20")
    travel("w","hero.y < -242")
    travel("w","scene.location.id===7")
    travel("s","scene.location.id===12")
    assert evaluate("hero.wood===7 && scene.scrap===3 && scene.tools===2")
    approach(290,85)
    page.keyboard.down("d")
    page.wait_for_timeout(700)
    page.keyboard.up("d")
    assert evaluate("scene.location.id===12 && hero.x<320")
    approach(294,15)
    evaluate("""scene.clock=79""")
    wait("scene.enemies.some(e=>e.stalker)")
    evaluate("""()=>{scene.fuel=0;scene.spawn(295,36,'dead',-1,false,{x:295,y:36});
      window.zombie=scene.enemies.at(-1);zombie.alertUntil=scene.elapsed+10;
      window.stalker=scene.enemies.find(e=>e.stalker);
      Object.assign(stalker,{x:268,y:15});
      Object.assign(stalker.brain,{phase:'chase',until:0,lastSeen:scene.elapsed,lastKnown:{x:hero.x,y:hero.y}});
    }""")
    travel("d","scene.location.id===13")
    assert evaluate("stalker.following && zombie.following && !stalker.pic.visible && !zombie.pic.visible")
    wait("!stalker.following && !zombie.following && stalker.pic.visible && zombie.pic.visible")
    assert evaluate("world.locationAt(stalker.x,stalker.y).id===scene.location.id && world.locationAt(zombie.x,zombie.y).id===scene.location.id")
    press("5")
    page.wait_for_selector("#dialog canvas")
    assert "Преследователь рядом" in page.locator("#dialog").inner_text()
    page.locator("#dialog canvas").click(position={"x":440,"y":350})
    assert evaluate("scene.waypoint && world.locationAt(scene.waypoint.x,scene.waypoint.y).row===3")
    press("Escape")
    travel("a","scene.location.id===12")
    evaluate("scene.clock=120")
    wait("!scene.night && !scene.enemies.includes(stalker)")
    approach(0,231)
    travel("s","scene.location.id===17")
    approach(296,680)
    travel("d","scene.location.id===18")
    approach(640,747)
    travel("s","scene.location.id===23")
    approach(951,1190)
    travel("d","scene.location.id===24")
    print("Real keyboard room transitions, persistent load/inventory and delayed two-enemy pursuit OK")
    for idx,building in enumerate(evaluate("world.blocks")):
        x,y=building["x"],building["y"]
        approach(x,y+21)
        travel("w",f"hero.y<{y-84}")
        travel("d",f"hero.x>{x+46}")
        wait('document.querySelector("#tip").textContent.includes("этаж") || document.querySelector("#tip").textContent.includes("подвал")')
        press("e")
        wait(f'scene.room==="city-{idx}"')
        assert evaluate("scene.enemies.some(e=>e.floor===scene.room && e.pic.visible)")
        assert evaluate("scene.terrain.every(p=>!p.displayList)")
        if idx==0:
            floor=evaluate("world.rooms[scene.room]")
            gate=floor["props"][1]
            direction=1 if floor["props"][0]["x"]>gate["x"] else -1
            approach(gate["x"]+direction*11,gate["y"]-6)
            press("e")
            wait("!scene.floorGates.get(scene.room).visible")
            travel("a" if direction==1 else "d",f"(hero.x-{gate['x']})*{direction} < -16")
            loot=floor["props"][2]
            approach(loot["x"],loot["y"]+10)
            press("e")
            wait("scene.lootedFloors.has(scene.room) && scene.parts===2")
        stair=evaluate("world.rooms[scene.room].props[0]")
        approach(stair["x"],stair["y"]-12)
        press("e")
        wait("!scene.room")
        assert evaluate(f"Math.abs(hero.x-{x+52})<12 && Math.abs(hero.y-{y-100})<24")
    print("Seven city stairs, locked-room barrier and rare loot OK")
    approach(434, -69)
    press("e")
    wait('scene.room==="crypt"')
    approach(4501, -3)
    press("e")
    wait('scene.room==="vault"')
    stair=evaluate("world.rooms.vault.props[0]")
    approach(stair["x"],stair["y"]-12)
    press("e")
    wait('scene.room==="crypt"')
    approach(4450,41)
    press("e")
    wait("!scene.room")
    evaluate("scene.buildings.house=1;scene.refreshCamp()")
    approach(-106, -10)
    press("e")
    wait('scene.room==="house"')
    approach(3115,27)
    press("e")
    wait('scene.room==="attic"')
    stair=evaluate("world.rooms.attic.props[0]")
    approach(stair["x"],stair["y"]-12)
    press("e")
    wait('scene.room==="house"')
    approach(3060,43)
    press("e")
    wait("!scene.room")
    approach(293,15)
    press("p")
    wait("scene.players.length===2")
    evaluate("scene.players[1].wood=4")
    travel("d","scene.location.id===13")
    assert evaluate("scene.players.every(p=>world.locationAt(p.x,p.y).id===scene.location.id) && scene.players[1].wood===4")
    print("Camp and crypt stairs, co-op transition OK")
    assert evaluate("[...scene.children.list,...scene.scenery].every(o=>o.texture?.key!=='__MISSING')")
    assert not errors, errors
    browser.close()
