function verify(challenge) {
  return new Promise((resolve, reject) => {
    const url = new URL(challenge.url, location.href);
    if (url.origin !== location.origin) {
      reject({ code: "wconvert_verification_failed", message: challenge.failed });
      return;
    }
    const dialog = document.createElement("dialog");
    dialog.setAttribute("aria-label", challenge.title);
    dialog.style.cssText = "display:block;box-sizing:border-box;position:fixed;inset:0;margin:auto;padding:16px;border:1px solid #d4d8dc;border-radius:12px;background:white;color:#17202a;width:420px;max-width:calc(100% - 24px);max-height:calc(100% - 24px);overflow:auto;";
    const heading = document.createElement("h2");
    heading.textContent = challenge.title;
    heading.style.cssText = "font:600 18px/1.4 system-ui;margin:0 0 8px;";
    const close = document.createElement("button");
    close.type = "button";
    close.textContent = challenge.cancel;
    close.style.cssText = "font:14px/1.5 system-ui;padding:8px 12px;cursor:pointer;border:1px solid #aab1b8;border-radius:6px;color:#17202a;background:white;";
    const status = document.createElement("p");
    status.setAttribute("role", "status");
    status.textContent = challenge.loading;
    status.style.cssText = "font:14px/1.5 system-ui;margin:8px 0;";
    const frame = document.createElement("iframe");
    frame.title = challenge.title;
    frame.src = url.href;
    frame.referrerPolicy = "no-referrer";
    frame.style.cssText = "display:block;width:100%;height:160px;max-height:65vh;border:0;background:white;";
    dialog.append(heading, status, frame, close);
    for (const element2 of [dialog, heading, status, frame, close]) {
      for (const property of Array.from(element2.style)) element2.style.setProperty(property, element2.style.getPropertyValue(property), "important");
    }
    const previous = document.activeElement;
    let settled = false;
    const finish = (token, message = challenge.failed) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      window.removeEventListener("message", receive);
      dialog.close();
      dialog.remove();
      previous?.focus();
      if (token) resolve(token);
      else reject({ code: "wconvert_verification_failed", message });
    };
    const receive = (event) => {
      if (event.origin !== url.origin || event.source !== frame.contentWindow) return;
      if (event.data?.type === "wconvert:verification-ready") {
        status.remove();
        if ([160, 260, 560].includes(event.data.height)) frame.style.setProperty("height", `${event.data.height}px`, "important");
      }
      if (event.data?.type === "wconvert:verification") finish(typeof event.data.token === "string" && event.data.token.length <= 4096 ? event.data.token : void 0);
    };
    const timeout = setTimeout(() => finish(), 18e4);
    close.onclick = () => finish(void 0, challenge.cancelled);
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      finish(void 0, challenge.cancelled);
    });
    frame.onerror = () => finish();
    window.addEventListener("message", receive);
    document.body.append(dialog);
    try {
      dialog.showModal();
      close.focus();
    } catch {
      finish();
    }
  });
}
const element = document.getElementById("wconvert-verification-config");
if (element) initialize(element);
function initialize(element2) {
  const config = JSON.parse(element2.textContent);
  const providers = {
    turnstile: "https://challenges.cloudflare.com/turnstile/v0/api.js",
    recaptcha: "https://www.google.com/recaptcha/api.js",
    hcaptcha: "https://js.hcaptcha.com/1/api.js"
  };
  const host = window;
  const status = document.getElementById("status");
  const ready = (height) => parent.postMessage({ type: "wconvert:verification-ready", height }, config.origin);
  const notify = (token) => {
    parent.postMessage({ type: "wconvert:verification", token }, config.origin);
  };
  const fail = () => {
    status.textContent = config.failed;
    notify();
  };
  const timeout = setTimeout(fail, 2e4);
  host.wconvertChallengeReady = () => {
    clearTimeout(timeout);
    if (config.provider === "none") {
      fail();
      return;
    }
    const api = config.provider === "recaptcha" ? host.grecaptcha : host[config.provider];
    if (!api) {
      fail();
      return;
    }
    try {
      ready(config.provider === "recaptcha" ? 560 : config.provider === "hcaptcha" ? 260 : 160);
      api.render(document.getElementById("widget"), {
        sitekey: config.siteKey,
        ...config.provider === "turnstile" ? { action: "wconvert_capture", size: "flexible" } : { size: "compact" },
        ...config.provider === "hcaptcha" ? { "open-callback": () => ready(560), "close-callback": () => ready(260) } : {},
        callback: (token) => notify(token),
        "error-callback": fail,
        "expired-callback": fail
      });
    } catch {
      fail();
    }
  };
  if (config.provider === "none" || !config.siteKey) {
    clearTimeout(timeout);
    fail();
  } else {
    const script = document.createElement("script");
    script.src = `${providers[config.provider]}?render=explicit&onload=wconvertChallengeReady${config.provider === "hcaptcha" ? "&recaptchacompat=off" : ""}`;
    script.async = true;
    script.onerror = () => {
      clearTimeout(timeout);
      fail();
    };
    document.head.append(script);
  }
}
export {
  verify
};
