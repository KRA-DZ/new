"""Play the new expedition loop in Chromium. Use fixtures for distance and time only."""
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
    js, wait, press = page.evaluate, page.wait_for_function, page.keyboard.press

    def start():
        page.wait_for_selector("#life img", timeout=90000)
        js("""async()=>{
          const {game}=await import(document.querySelector('script[src*=main]').src)
          window.s=game.scene.scenes[0]
          window.p=s.players[0]
          window.w=await import('/src/world.ts')
        }""")

    def place(x, y):
        js(f"Object.assign(p,{{x:{x},y:{y},ifr:200}});s.goal=undefined;void 0")
        page.wait_for_timeout(160)

    def travel(key, goal):
        page.keyboard.down(key)
        try:
            wait(goal, timeout=8000)
        except Exception:
            print(key, goal, js("[p.x,p.y,s.room,s.location.id,s.page,s.clock]"),errors)
            raise
        finally:
            page.keyboard.up(key)

    def axis(x=None,y=None):
        for coord,v,plus,minus in [("x",x,"d","a"),("y",y,"s","w")]:
            if v is None:
                continue
            for _ in range(3):
                delta=v-js("p."+coord)
                if abs(delta)<6:
                    break
                travel(plus if delta>0 else minus,f"p.{coord}"+(">=" if delta>0 else "<=")+str(v-(3 if delta>0 else -3)))
            assert abs(js("p."+coord)-v)<9, (v,js("[p.x,p.y,s.room]"))

    def check_floors():
        failures=js("""()=>{
          function reach(start,valid,step=5){
            const q=[start],seen=new Set()
            for(let i=0;i<q.length;i++) {
              const a=q[i]
              for(const [dx,dy] of [[step,0],[0,step],[-step,0],[0,-step]]){
                const x=a.x+dx,y=a.y+dy,key=x*4096+y
                if(seen.has(key)||!valid(x,y))continue
                seen.add(key);q.push({x,y})
              }
            }
            return p=>q.some(a=>w.dist(a,p)<17)
          }
          const bad=[]
          for(const [id,floor] of Object.entries(w.rooms)){
            if(!floor.walls) continue
            const entry={x:floor.props[0].x,y:29}
            const test=locked=>reach(entry,(x,y)=>s.floorBounds(id,x,y)&&
              !floor.walls.some((rect,index)=>(index!==2||locked)&&w.overlaps(rect,x,y)))
            const locked=test(true),open=test(false)
            if(!locked(floor.props[1]) || locked(floor.props[2]))bad.push(id+' gate')
            for(const p of floor.props.filter(a=>!a.decor))if(!open(p))bad.push(id+' '+p.key)
          }
          for(const l of w.locations.filter(a=>a.biome==='city')){
            const same=a=>w.locationAt(a.x,a.y)===l
            const rects=s.cityObstacles.filter(same)
            const possible=reach({x:l.x,y:l.roadY},(x,y)=>x>l.left&&x<l.right&&y>l.top&&y<l.bottom&&
              !w.wet(x,y)&&!rects.some(a=>w.overlaps(a,x,y)),6)
            for(const p of [...w.caches,...w.floorEntries].filter(same))
              if(!possible(p))bad.push([l.id,p.x,p.y,p.name])
          }
          return bad
        }""")
        assert not failures, failures

    start()
    check_floors()
    print("All city loot, stairs and locked floors reachable, no gate bypass")
    page.click("#mini")
    assert page.locator("#dialog .legend span").count()>=6
    press("Escape")
    js("s.tools=6;s.scrap=3;s.boards=14;s.buildings.house=1;s.buildings.mill=1;s.refreshCamp()")
    place(1450,563)
    travel("w","p.y<450")
    travel("d","p.x>1499")
    press("e")
    for level in range(2,6):
        room="city-7"+("-"+str(level) if level!=2 else "")
        wait(f"s.room==='{room}'")
        js("p.ifr=200")
        props=js("w.rooms[s.room].props")
        stair,gate,locker=props[:3]
        sign=1 if locker["x"]>stair["x"] else -1
        axis(x=gate["x"]-sign*14,y=gate["y"]-7)
        press("e")
        wait("!s.floorGates.get(s.room).visible",timeout=2000)
        axis(x=locker["x"]-sign*24)
        if level==5:
            axis(y=locker["y"]+6)
            axis(x=locker["x"])
            press("e")
            assert js("s.lootedFloors.has(s.room)&&s.parts===4&&s.tools===4")
            press("e")
            assert js("s.parts===4")
        else:
            axis(y=39)
            axis(x=locker["x"])
            press("e")
    for level in [5,4,3,2]:
        props=js("w.rooms[s.room].props")
        stair,gate,locker=props[:3]
        sign=1 if locker["x"]>stair["x"] else -1
        axis(x=locker["x"]-sign*24,y=gate["y"]-7)
        axis(x=stair["x"]+sign*21)
        axis(y=36)
        axis(x=stair["x"])
        press("e")
        wait(f"s.history.length==={level-2}",timeout=2500)
    assert js("!s.room&&Math.abs(p.x-1502)<12")
    print("Walked five storeys up and down, quiet entry and unique loot")
    place(54,440)
    press("e")
    assert js("s.ferryBuilt&&s.boards===6&&s.scrap===5")
    press("e")
    wait("s.location.id===24")
    js("p.wood=16;p.ifr=200;s.clock=30")
    place(1120,1074)
    travel("w","p.y<950")
    travel("d","p.x>1167")
    press("e")
    wait("s.room==='city-5'")
    gate=js("w.rooms[s.room].props[1]")
    place(gate["x"]+12,gate["y"]-7)
    press("Space")
    wait("s.enemies.filter(e=>e.floor==='city-5').length===2 && s.enemies.some(e=>!e.floor&&e.alertUntil>s.elapsed)")
    travel("a",f"p.x<{gate['x']-24}")
    locker=js("w.rooms[s.room].props[2]")
    place(locker["x"],locker["y"]+8)
    press("e")
    wait("p.cargo.visible && s.moduleCarrier===0 && p.wood===6 && s.storedAtGarage===10")
    place(*js("[w.rooms[s.room].props[0].x,33]"))
    press("e")
    wait("!s.room")
    place(1084,1160)
    press("e")
    wait("s.location.id===17 && p.cargo.visible")
    place(-146,-20)
    press("e")
    wait("s.powered && s.power==='light' && !p.cargo.visible && s.boards===0")
    press("4")
    page.locator("#dialog button").filter(has_text="Питание").click()
    page.locator("#dialog button").filter(has_text="Резерв • брёвна").click()
    assert js("s.power==='mill' && s.reserves.log===4")
    press("Escape")
    print("Noisy breach, carrying capacity, two-way ferry, generator and power switch OK")
    place(-106,-10)
    js("s.queue=2;s.clock=77.8;s.fuel=60;s.buildings.walls=1;s.buildFence()")
    press("e")
    wait("s.room==='house' && s.night && s.fuel<60 && s.charge<36 && s.boards>=2")
    place(3004,1)
    press("e")
    assert js("s.night && document.querySelector('#notice').textContent.includes('отразите')")
    wait("s.litGate().hp<s.litGate().max",timeout=10000)
    js("s.clock=119.99")
    wait("s.day===2 && !s.night")
    assert js("s.report.includes('урон ограде') && !s.enemies.some(e=>e.raider||e.stalker)")
    page.reload()
    start()
    assert js("""s.day===2&&s.room==="house"&&s.powered&&s.ferryBuilt&&s.lootedFloors.has('city-7-5')&&
      s.lootedFloors.has('city-5')&&!s.floorGates.get('city-7-5').visible&&
      s.reserves.log===4&&s.fence.sections.some(a=>a.hp<a.max)&&p.wood===6&&s.storedAtGarage===10""")
    place(3060,44)
    press("e")
    wait("!s.room")
    js("s.buildings.shop=1;s.refreshCamp();s.counter.log=10;s.clock=4")
    before=js("s.coins")
    wait("s.order.filled===s.order.quota",timeout=22000)
    assert js("s.coins") == before+20+js("s.order.bonus")
    print("Sales fulfilled a new daily order with a single bonus")
    for idx, boss in enumerate(js("w.lairs")):
        place(boss["x"],boss["y"]+16)
        js(f"s.enemies.find(e=>e.boss==={idx}).hp=1;p.cd=0")
        press("2")
        press("Space")
        wait(f"s.slain.has({idx})",timeout=2500)
    wait("s.page==='win'")
    assert js("s.beam()===128&&s.snares.some(a=>a.visible)")
    press("Escape")
    assert js("[...s.children.list,...s.scenery].every(o=>o.texture?.key!=='__MISSING')")
    assert not errors,errors
    print("Offscreen siege, sleep lock, mill, dawn save, reload, boss rewards and victory OK. No browser errors.")
    browser.close()
