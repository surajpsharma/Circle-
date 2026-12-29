"""Clicks through Time Capsule and Circles on a phone-sized screen, with a fake Supabase and Cloudinary.

Build first:  NEXT_PUBLIC_SUPABASE_URL=https://mock.supabase.co NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=test npm run build
Then:         npm start &  python3 tests/capsule_ui.py
"""
import base64, json, sys, time
from datetime import datetime, timedelta, timezone
from playwright.sync_api import sync_playwright

BASE = "http://localhost:3000"
ME, FRIEND = "11111111-1111-1111-1111-111111111111", "22222222-2222-2222-2222-222222222222"
PNG = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==")
iso = lambda d: (datetime.now(timezone.utc) + d).isoformat()
inserted, added, blocks = [], [], []
state = {"admin": False, "blocked": False, "reason": None}
user = {"id": ME, "aud": "authenticated", "role": "authenticated", "email": "me@test.invalid"}
my_post = {"id": "p1", "author_id": ME, "image_url": "https://res.cloudinary.com/x/image/upload/v1/a.png", "media_type": "image",
           "caption": "my sealed photo", "created_at": iso(timedelta()), "opens_at": iso(timedelta(days=2, hours=3)),
           "published_at": iso(timedelta(days=2)), "author": {"username": "me_user", "avatar_url": None},
           "likes": [], "saves": [], "comments": [], "audience": "family"}
capsule = {"post_id": "p2", "opens_at": iso(timedelta(hours=5, minutes=20)), "author": {"username": "friend_user", "avatar_url": None}}

def fake(route):
    req, url = route.request, route.request.url
    one = "vnd.pgrst.object" in req.headers.get("accept", "")
    def reply(body, status=200):
        route.fulfill(status=status, body=json.dumps(body), content_type="application/json",
                      headers={"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*"})
    if req.method == "OPTIONS": return reply({})
    if "/auth/v1/" in url: return reply(user)
    if "/rpc/my_status" in url: return reply(state)
    if "/rpc/admin_stats" in url: return reply({"users": 5, "new_week": 5, "blocked": 0, "posts": 3, "messages": 12, "reports": 1, "support": 1})
    if "/rpc/admin_users" in url: return reply([{"id": FRIEND, "username": "friend_user", "full_name": "", "email": "f@test.invalid",
        "created_at": iso(timedelta()), "last_sign_in_at": None, "blocked": False, "reason": None, "admin": False, "posts": 1}])
    if "/rpc/admin_set_block" in url:
        blocks.append(req.post_data_json)
        return reply(None)
    if "/rest/v1/circle_members" in url:
        if req.method == "POST":
            added.append(req.post_data_json)
            return reply([], 201)
        return reply([])
    if "/rest/v1/capsules" in url: return reply([capsule])
    if "/rest/v1/posts" in url:
        if req.method == "POST":
            inserted.append(req.post_data_json)
            return reply([], 201)
        if "id=eq.p2" in url: return reply([])
        return reply([my_post])
    if "/rest/v1/profiles" in url:
        if "username=eq.friend_user" in url:
            friend = {"id": FRIEND, "username": "friend_user", "full_name": "", "bio": "", "link": "", "avatar_url": None}
            return reply(friend if one else [friend])
        me = {"id": ME, "username": "me_user", "avatar_url": None}
        if not one:
            return reply([{"id": FRIEND, "username": "friend_user", "full_name": "", "avatar_url": None}])
        return reply(me if one else [me])
    return reply([])

def check(ok, name):
    print(("PASS " if ok else "FAIL ") + name)
    if not ok: sys.exit(1)

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    session = {"access_token": "a.b.c", "refresh_token": "r", "token_type": "bearer", "expires_in": 3600,
               "expires_at": int(time.time()) + 3600, "user": user}
    page.add_init_script(f"localStorage.setItem('sb-mock-auth-token', {json.dumps(json.dumps(session))})")
    page.route("https://mock.supabase.co/**", fake)
    page.route("https://res.cloudinary.com/**", lambda r: r.fulfill(body=PNG, content_type="image/png"))
    page.route("**/api/upload-signature", lambda r: r.fulfill(content_type="application/json",
               body=json.dumps({"uploadUrl": "https://api.cloudinary.com/upload", "fields": {}})))
    page.route("https://api.cloudinary.com/**", lambda r: r.fulfill(content_type="application/json", headers={"access-control-allow-origin": "*"},
               body=json.dumps({"secure_url": "https://res.cloudinary.com/x/image/upload/v1/n.png", "bytes": 70})))

    page.goto(BASE + "/feed")
    page.wait_for_selector(".capsule")
    check("friend_user" in page.inner_text(".capsule") and "5h" in page.inner_text(".capsule"), "feed shows friend's countdown")
    check("Only you can see this" in page.inner_text("article"), "own capsule is marked sealed")
    check("Family" in page.inner_text("article"), "post shows which circle it is for")
    page.wait_for_selector(".suggest-card")
    check("friend_user" in page.inner_text(".suggest"), "feed suggests people")
    page.screenshot(path="/tmp/feed.png", full_page=True)

    page.goto(BASE + "/people")
    page.wait_for_selector("input.search")
    page.wait_for_timeout(800)
    check(page.locator(".person").count() == 0, "search lists nobody before typing")
    page.fill("input.search", "f")
    page.wait_for_timeout(500)
    check(page.locator(".person").count() == 0, "one letter is not enough")
    page.fill("input.search", "fr")
    page.wait_for_selector(".person")
    check("friend_user" in page.inner_text(".person"), "typing finds the person")

    page.goto(BASE + "/chat")
    page.click("text=New chat or group")
    page.wait_for_timeout(800)
    check("friend_user" not in page.inner_text("main"), "new chat lists nobody before typing")

    page.goto(BASE + "/u/friend_user")
    page.click("button:has-text('College')")
    page.wait_for_selector("button:has-text('College ✓')")
    check(added == [{"member_id": FRIEND, "kind": "college"}], "friend is added to a circle")
    page.screenshot(path="/tmp/person.png")

    page.goto(BASE + "/p/p2")
    page.wait_for_selector(".capsule")
    check(page.locator("article").count() == 0, "shared link to a locked capsule shows only the countdown")

    page.goto(BASE + "/new")
    page.set_input_files("input[type=file]", files=[{"name": "a.png", "mimeType": "image/png", "buffer": PNG}])
    page.check(".switch input")
    when = page.locator("input[type=datetime-local]")
    check(when.input_value() != "", "tomorrow is filled in by default")
    page.screenshot(path="/tmp/new.png")
    when.fill("2020-01-01T10:00")
    page.eval_on_selector("form", "f => f.noValidate = true")
    page.click("text=Seal capsule")
    check("future" in page.inner_text("main") and not inserted, "past date is refused before upload")
    when.fill((datetime.now() + timedelta(days=3)).strftime("%Y-%m-%dT%H:%M"))
    page.click("text=Seal capsule")
    page.wait_for_url("**/feed")
    check(bool(inserted) and inserted[0].get("opens_at", "").endswith("Z"), "capsule is saved with its opening time")

    page.goto(BASE + "/new")
    page.set_input_files("input[type=file]", files=[{"name": "a.png", "mimeType": "image/png", "buffer": PNG}])
    page.click("button:has-text('Friends')")
    page.screenshot(path="/tmp/new.png", full_page=True)
    page.click("form button:has-text('Share')")
    page.wait_for_url("**/feed")
    check("opens_at" not in inserted[1], "a normal post has no lock")
    check(inserted[0]["audience"] == "all" and inserted[1]["audience"] == "friends", "chosen audience is saved")
    page.goto(BASE + "/admin")
    page.wait_for_selector("text=Page not found")
    check(page.locator(".stat").count() == 0, "a normal account gets no admin page")

    state["admin"] = True
    page.goto(BASE + "/admin")
    page.wait_for_selector(".stat")
    check("Open reports" in page.inner_text("main"), "admin sees the overview")
    page.screenshot(path="/tmp/admin.png")
    page.click(".admin-tabs >> text=Users")
    page.once("dialog", lambda d: d.accept("spam"))
    page.click("button:text-is('Block')")
    page.wait_for_timeout(800)
    check(blocks == [{"target": FRIEND, "block": True, "why": "spam"}], "admin can block with a reason")
    page.screenshot(path="/tmp/users.png")

    state.update(admin=False, blocked=True, reason="spam")
    page.goto(BASE + "/feed")
    page.wait_for_selector("text=Account blocked")
    check(page.locator("article").count() == 0 and page.locator(".dock").count() == 0, "blocked account is shut out")
    page.click("text=Contact Support")
    page.wait_for_url("**/support")
    page.wait_for_selector(".thread")
    check("Account blocked" not in page.inner_text("main"), "blocked account can still reach support")
    visitor = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    visitor.on("pageerror", lambda e: errors.append(str(e)))
    visitor.emulate_media(color_scheme="dark", reduced_motion="reduce")
    visitor.goto(BASE + "/")
    visitor.wait_for_selector(".landing")
    check(visitor.locator(".features > div").count() == 4 and visitor.locator("header").count() == 0, "welcome page shows the features")
    check(visitor.evaluate("document.documentElement.scrollWidth <= innerWidth"), "welcome page fits the phone")
    visitor.screenshot(path="/tmp/home.png", full_page=True)
    visitor.emulate_media(color_scheme="light")
    visitor.goto(BASE + "/signup")
    visitor.wait_for_selector(".auth-card")
    check("admin" not in visitor.inner_text("body").lower(), "signup has no admin note")
    check(visitor.locator("header").count() == 0, "sign-in pages have their own logo")
    visitor.fill("input[name=password]", "secret123")
    visitor.click("button.peek")
    check(visitor.get_attribute("input[name=password]", "type") == "text", "password can be shown")
    visitor.screenshot(path="/tmp/signup.png", full_page=True)
    visitor.goto(BASE + "/login")
    visitor.wait_for_selector(".auth-card")
    visitor.screenshot(path="/tmp/login.png", full_page=True)
    check(not errors, f"no page errors {errors}")
    browser.close()
