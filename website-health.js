(() => {
  "use strict";
  const endpoint = "https://osavauxqnqfecpxahwgp.supabase.co/functions/v1/website-health";
  const labels = {
    unknown: "Not yet reported",
    operational: "Operational",
    degraded: "Limited service",
    unavailable: "Unavailable"
  };
  const display = document.getElementById("websiteHealthDisplay");
  const admin = document.getElementById("websiteHealthAdmin");
  const form = document.getElementById("websiteHealthForm");
  const feedback = document.getElementById("websiteHealthFeedback");
  const request = async (options) => {
    const response = await fetch(endpoint, {signal: AbortSignal.timeout(6000), ...options});
    if (!response.ok) throw new Error("Status request failed");
    const result = await response.json();
    if (result.scope !== "website-services" || !Object.hasOwn(labels,result.availability))
      throw new Error("Unexpected status response");
    return result;
  };
  if (display) {
    const refresh = async () => {
      try {
        const status = await request();
        display.textContent = "Website services: " + labels[status.availability] + (status.note ? " · " + status.note : "");
      } catch {
        display.textContent = "Website services: Status unavailable";
      }
      display.hidden = false;
    };
    void refresh();
    setInterval(refresh,60000);
  }
  if (!admin || !form) return;
  let initialized = false;
  const init = async (auth) => {
    if (initialized) return;
    if (String(auth?.profile?.id ?? "") !== "805839629315604550") return;
    initialized = true;
    admin.hidden = false;
    const availability = form.elements.namedItem("availability");
    const note = form.elements.namedItem("note");
    const submit = form.querySelector('button[type="submit"]');
    try {
      const result = await request();
      if (result.availability!=="unknown") availability.value=result.availability;
      note.value=result.note;
      submit.disabled=false;
    } catch { feedback.textContent="Could not load the website status. Refresh to retry."; }
    form.addEventListener("submit",async (event) => {
      event.preventDefault();
      submit.disabled=true;
      feedback.textContent="Saving...";
      try {
        const {data:{session}}=await auth.client.auth.getSession();
        if (!session?.access_token) throw new Error("Session unavailable");
        await request({method:"POST",headers:{Authorization:"Bearer "+session.access_token,"Content-Type":"application/json"},
          body:JSON.stringify({availability:availability.value,note:note.value})});
        feedback.textContent="Website service status saved.";
      } catch { feedback.textContent="Could not save. Check your admin sign-in and retry."; }
      finally { submit.disabled=false; }
    });
  };
  void init(window.lithiumAuth);
  window.addEventListener("lithium:signed-in", e => void init(e.detail));
})();
