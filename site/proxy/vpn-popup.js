// Offers the free Residential VPN app before a website opens from the landing
// form, as one of 16 variations: a design (1 to 4) and a version letter.
// Designs: 1 Residential VPN, 2 web proxy words, 3 and 4 the same two, bigger.
// Versions: a download, b download with the X after 5 seconds, c and d the same
// two opening residentialvpn.io. The browser picks one and keeps it. What people
// press is counted by Shifter; the address they want to open is never sent.
const VPN_VARIANTS = [1,2,3,4].flatMap(design => ['a','b','c','d'].map(version => design + version));
const VPN_KEY = 'ipinfo-vpn-popup-v1';
const VPN_EVENTS = 'https://shifter.io/panel/api/popup-event';
// Answers with the visitor's IPv4. Asked only after a press on the main button.
const VPN_IPV4 = 'https://thrum.residentialvpn.io/ip';
const VPN_CDN = 'https://residential-vpn.b-cdn.net/residential-vpn.';
const VPN_APPS = {
  macos:{file:'pkg', label:'Download for macOS', name:'macOS', device:'Your Mac'},
  windows:{file:'exe', label:'Download for Windows', name:'Windows', device:'Your Windows PC'},
  linux:{file:'AppImage', label:'Download for Linux', name:'Linux', device:'Your Linux computer'},
  android:{file:'apk', label:'Download the Android app', name:'Android', device:'Your Android phone'}
};
function vpnSystem() {
  const agent = navigator.userAgent, platform = navigator.userAgentData?.platform || navigator.platform || '';
  if (/CrOS|Android/i.test(agent)) return 'android';
  // iPhone and iPad have no app; iPadOS reports itself as a Mac with touch.
  if (/iPhone|iPad|iPod/.test(agent) || (/Mac/.test(platform) && navigator.maxTouchPoints > 1)) return null;
  return [['windows',/Win/i],['macos',/Mac/i],['linux',/Linux/i]].find(([, test]) => test.test(platform))?.[0] || null;
}
function vpnSite(address) {
  try {
    const host = new URL(/^https?:\/\//i.test(address) ? address : 'https://' + address).hostname;
    return host.includes('.') ? host.replace(/^www\./,'') : null;
  } catch { return null; }
}
// Storage can be blocked: then the choice lasts for this page only.
function vpnKept(name, value) {
  try {
    if (value === undefined) return localStorage.getItem(VPN_KEY + name) || '';
    localStorage.setItem(VPN_KEY + name, value);
  } catch { /* blocked */ }
  return '';
}
function vpnVariant() {
  // ?popup=3b shows one variation, never on the live site.
  const forced = location.hostname !== 'ip-info.com' && new URLSearchParams(location.search).get('popup');
  if (VPN_VARIANTS.includes(forced)) return forced;
  const kept = vpnKept('');
  if (VPN_VARIANTS.includes(kept)) return kept;
  const variant = VPN_VARIANTS[Math.floor(Math.random() * VPN_VARIANTS.length)];
  vpnKept('', variant);
  return variant;
}
const vpnId = () => [...crypto.getRandomValues(new Uint8Array(8))].map(byte => byte.toString(16).padStart(2,'0')).join('');
function vpnVisitor() {
  const kept = vpnKept('-id');
  if (/^[a-f0-9]{16}$/.test(kept)) return kept;
  const id = vpnId();
  vpnKept('-id', id);
  return id;
}
// The page sends no referrer; these requests carry only the site's origin.
function vpnSend(event) {
  fetch(VPN_EVENTS,{method:'POST',mode:'no-cors',keepalive:true,credentials:'omit',referrerPolicy:'strict-origin',body:JSON.stringify(event)}).catch(() => {});
}
export class VpnPopup {
  constructor() {
    this.system = vpnSystem();
    if (!this.system) return;
    document.getElementById('web-proxy').append(document.getElementById('vpn-popup-template').content.cloneNode(true));
    this.root = document.getElementById('vpn-popup');
    const app = VPN_APPS[this.system], download = this.part('download');
    this.variant = vpnVariant();
    const [design, version] = this.variant;
    this.big = design > 2;
    this.waits = version === 'b' || version === 'd';
    this.visits = version === 'c' || version === 'd';
    this.visitor = vpnVisitor();
    this.did = new Set(vpnKept('-did').split(',').filter(Boolean));
    if (design === '2' || design === '4') {
      this.part('title').textContent = 'Free Web Proxy App';
      this.part('text').innerHTML = 'Install our free <b class="hl">Residential VPN</b> app once, then use <b>your own browser</b>.';
    }
    this.root.classList.toggle('big', this.big);
    if (this.big) this.later(() => this.picture(document.getElementById('country').value || 'us'));
    this.root.dataset.system = this.system;
    this.part('device').textContent = app.device;
    download.href = this.visits ? `https://residentialvpn.io/?utm_source=ip-info.com&utm_medium=web_proxy_popup&utm_content=popup_${this.variant}` : VPN_CDN + app.file;
    download.querySelector('span').textContent = this.visits ? `Get it free for ${app.name}` : app.label;
    this.part('out').toggleAttribute('hidden', !this.visits);
    this.part('glyph').setAttribute('href','#vpn-' + this.system);
    // A tap outside the card does nothing.
    for (const name of ['close','continue']) this.part(name).onclick = () => this.close(true, name);
    download.onclick = () => { this.close(false, this.visits ? 'site' : 'download'); this.trackIpv4(); };
    // Tab closed or page left with nothing pressed.
    addEventListener('pagehide', () => { if (!this.root.hidden) vpnSend(this.event('leave')); });
    this.root.addEventListener('keydown', event => this.key(event));
  }
  part(name) { return this.root.querySelector(`[data-vpn="${name}"]`); }
  later(work) { 'requestIdleCallback' in window ? requestIdleCallback(work,{timeout:4000}) : setTimeout(work,200); }
  event(action) {
    const {id, at} = this.view;
    return {v:id, u:this.visitor, p:this.variant, e:action, o:this.system, l:'en', t:Math.round(performance.now() - at)};
  }
  // After paint. `f` lists what this visitor does for the first time, so people
  // are counted with daily totals only.
  track(action) {
    const event = this.event(action);
    setTimeout(() => {
      const names = [action];
      if (action === 'download' || action === 'site') names.push('main');
      if (action !== 'shown') names.push('acted');
      const first = names.filter(name => !this.did.has(name));
      first.forEach(name => this.did.add(name));
      if (first.length) vpnKept('-did', [...this.did].join(','));
      vpnSend({...event, f:first});
    });
  }
  async trackIpv4() {
    const event = this.event('ip4'), stop = new AbortController();
    setTimeout(() => stop.abort(), 8000);
    try {
      const response = await fetch(VPN_IPV4,{credentials:'omit',cache:'no-store',signal:stop.signal});
      const ip = response.ok ? (await response.text()).trim() : '';
      if (/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) vpnSend({...event, i:ip});
    } catch { /* blocked, offline or slow */ }
  }
  // Versions b and d: the X and Esc work after 5 seconds, the link right away.
  countdown() {
    const close = this.part('close'), number = this.part('count');
    let left = this.waits ? 5 : 0;
    const set = () => {
      close.disabled = left > 0;
      number.hidden = !left;
      number.textContent = left;
    };
    clearInterval(this.timer);
    set();
    if (left) this.timer = setInterval(() => { left--; set(); if (!left) clearInterval(this.timer); },1000);
  }
  // Designs 3 and 4: the connected app on phones, a browser visiting sites on desktop.
  picture(country) {
    if (this.pictured === country) return;
    this.pictured = country;
    const names = new Intl.DisplayNames(['en'],{type:'region'});
    const countries = [country, ...['us','de','jp','br','gb'].filter(code => code !== country)].slice(0,4);
    const place = code => `<img src="${flagAsset(code)}" alt="">${names.of(code.toUpperCase())}`;
    const each = (list, html) => list.map(html).join('');
    const check = '<svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>';
    this.part('app').innerHTML = `<div class="vpn-ph"><div class="vpn-isl"></div><div class="vpn-app"><svg class="vpn-logo"><use href="#vpn-logo"/></svg><span class="vpn-st">Connected</span><div class="vpn-rows">${each(countries,(code,i) => `<span>${place(code)}${i ? '' : check}</span>`)}</div></div></div>`;
    this.part('tour').innerHTML = `<div class="vpn-brow"><div class="vpn-bar"><i></i><i></i><i></i>${each(['youtube.com','google.com','tiktok.com','muse.ai'],(name,i) => `<span class="vpn-tab" style="--i:${i}"><span>${name}</span></span>`)}<div class="vpn-ip">${each(countries,(code,i) => `<span style="--i:${i}">${place(code)}</span>`)}</div></div><div class="vpn-views">${each([4,5,10,8],(count,i) => `<div class="vpn-view vpn-v${i}" style="--i:${i}">${'<b></b>'.repeat(count)}</div>`)}</div></div>`;
  }
  // Returns false when there is nothing to offer, so the caller opens the site.
  offer(address, country, onContinue) {
    const site = this.root && vpnSite(address.trim());
    if (!site) return false;
    this.onContinue = onContinue;
    this.part('site').textContent = site;
    if (this.big) requestAnimationFrame(() => setTimeout(() => this.picture(country)));
    else this.route(country);
    this.view = {id:vpnId(), at:performance.now()};
    this.countdown();
    this.root.hidden = false;
    this.root.querySelector('.vpn-card').focus({preventScroll:true});
    this.track('shown');
    return true;
  }
  // Designs 1 and 2: the visitor's device, the app, home providers of the country.
  route(country) {
    this.part('flag').src = flagAsset(country);
    this.part('flag').hidden = !PROXY_FLAGS[country];
    const isps = VPN_ISPS[country] || [];
    this.part('isps').replaceChildren(...isps.map(name => {
      const item = document.createElement('span'), flag = document.createElement('img');
      flag.src = flagAsset(country); flag.alt = ''; flag.hidden = !PROXY_FLAGS[country];
      item.append(flag, name);
      return item;
    }));
    this.part('fan').replaceChildren(...isps.map((_, index) => {
      const path = document.createElementNS('http://www.w3.org/2000/svg','path'), y = (index + .5) / isps.length * 100;
      path.setAttribute('d',`M0 50 C50 50 50 ${y} 100 ${y}`);
      path.setAttribute('vector-effect','non-scaling-stroke');
      return path;
    }));
    this.part('fan').parentElement.hidden = !isps.length;
  }
  close(proceed, action) {
    if (this.root.hidden) return;
    this.root.hidden = true;
    clearInterval(this.timer);
    this.track(action);
    document.getElementById('go').focus({preventScroll:true});
    if (proceed) this.onContinue();
  }
  key(event) {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); if (!this.part('close').disabled) this.close(true,'escape'); return; }
    if (event.key !== 'Tab') return;
    // Keep keyboard focus inside the open pop-up.
    const items = [...this.root.querySelectorAll('a[href],button:not(:disabled)')];
    const edge = event.shiftKey ? items[0] : items.at(-1), active = document.activeElement;
    if (active === edge || (event.shiftKey && !items.includes(active))) {
      event.preventDefault();
      (event.shiftKey ? items.at(-1) : items[0]).focus();
    }
  }
}
