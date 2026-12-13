self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (event.request.method !== "POST" || url.pathname !== "/share") return;
  event.respondWith((async () => {
    const file = (await event.request.formData()).get("audio");
    if (file) await (await caches.open("shared")).put("/shared-audio",
      new Response(file, { headers: { "Content-Type": file.type, "x-name": encodeURIComponent(file.name) } }));
    return Response.redirect("/?shared=1", 303);
  })());
});
