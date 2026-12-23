import { test } from "node:test";
import assert from "node:assert/strict";
import { churchSlug, churchWelcomeFrom, loadChurchWelcome, welcomeEmbedUrl } from "./church-welcome.ts";

test("the run names its church by the slug Laser stored", () => {
  assert.equal(churchSlug({ church_page: "grace-chapel" }), "grace-chapel");
  assert.equal(churchSlug({ church_page: " Grace-Chapel " }), "grace-chapel");
  for (const bad of [undefined, "", "grace chapel", "../x", "-grace", 7]) {
    assert.equal(churchSlug({ church_page: bad }), null, String(bad));
  }
});

test("one YouTube, Facebook or Vimeo video plays in place; YouTube from youtube-nocookie", () => {
  const yt = "https://www.youtube-nocookie.com/embed/AbC123xyz_9?rel=0&autoplay=1";
  assert.equal(welcomeEmbedUrl("https://www.youtube.com/watch?v=AbC123xyz_9"), yt);
  assert.equal(welcomeEmbedUrl("https://youtu.be/AbC123xyz_9"), yt);
  assert.equal(welcomeEmbedUrl("https://www.youtube.com/shorts/AbC123xyz_9"), yt);
  assert.equal(welcomeEmbedUrl("https://vimeo.com/76979871"), "https://player.vimeo.com/video/76979871?autoplay=1");
  assert.match(welcomeEmbedUrl("https://www.facebook.com/grace/videos/1234567890")!, /^https:\/\/www\.facebook\.com\/plugins\/video\.php\?href=/);
});

test("a channel, a page, plain http or something else plays nothing", () => {
  for (const bad of ["", null, "http://www.youtube.com/watch?v=AbC123xyz_9", "https://www.youtube.com/@grace",
    "https://www.facebook.com/grace", "https://www.facebook.com/grace/videos/", "https://vimeo.com/grace",
    "https://example.com/welcome.mp4", "javascript:alert(1)"]) {
    assert.equal(welcomeEmbedUrl(bad), null, String(bad));
  }
});

test("the church's record becomes its name, its page and its welcome", () => {
  const w = churchWelcomeFrom("grace-chapel", { name: "Grace Chapel", welcome_video_url: "https://vimeo.com/76979871" });
  assert.deepEqual(w, {
    name: "Grace Chapel",
    page_url: "https://www.churchconnect.cloud/church/grace-chapel",
    embed_url: "https://player.vimeo.com/video/76979871?autoplay=1",
  });
  assert.equal(churchWelcomeFrom("grace-chapel", { name: "Grace Chapel" })!.embed_url, null);
  assert.equal(churchWelcomeFrom("grace-chapel", {}), null);
});

test("when ChurchConnect is slow, down or does not know the church, the coin still links to the church page", async () => {
  const real = globalThis.fetch;
  try {
    globalThis.fetch = (async () => new Response("{}", { status: 404 })) as typeof fetch;
    assert.deepEqual(await loadChurchWelcome("grace-chapel"), {
      name: "", page_url: "https://www.churchconnect.cloud/church/grace-chapel", embed_url: null,
    });
    globalThis.fetch = (async () => { throw new Error("down"); }) as typeof fetch;
    assert.equal((await loadChurchWelcome("grace-chapel"))!.page_url, "https://www.churchconnect.cloud/church/grace-chapel");
    globalThis.fetch = (async () => new Response(JSON.stringify({ name: "Grace Chapel", welcome_video_url: "https://youtu.be/AbC123xyz_9" }))) as typeof fetch;
    const ok = await loadChurchWelcome("grace-chapel");
    assert.equal(ok!.name, "Grace Chapel");
    assert.match(ok!.embed_url!, /youtube-nocookie/);
    assert.equal(await loadChurchWelcome(null), null);
  } finally {
    globalThis.fetch = real;
  }
});
