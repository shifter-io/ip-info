// Offers the free Residential VPN app before a website opens from the landing
// form. Nothing is measured or stored.
const VPN_CDN = 'https://residential-vpn.b-cdn.net/residential-vpn.';
const VPN_APPS = {
  macos:{file:'pkg', label:'Download for macOS', device:'Your Mac'},
  windows:{file:'exe', label:'Download for Windows', device:'Your Windows PC'},
  linux:{file:'AppImage', label:'Download for Linux', device:'Your Linux computer'},
  android:{file:'apk', label:'Download the Android app', device:'Your Android phone'}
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
export class VpnPopup {
  constructor() {
    this.system = vpnSystem();
    if (!this.system) return;
    document.getElementById('web-proxy').append(document.getElementById('vpn-popup-template').content.cloneNode(true));
    this.root = document.getElementById('vpn-popup');
    const app = VPN_APPS[this.system], download = this.part('download');
    this.root.dataset.system = this.system;
    this.part('device').textContent = app.device;
    download.href = VPN_CDN + app.file;
    download.querySelector('span').textContent = app.label;
    this.part('glyph').setAttribute('href','#vpn-' + this.system);
    // A tap outside the card does nothing.
    for (const name of ['close','continue']) this.part(name).onclick = () => this.close(true);
    download.onclick = () => this.close(false);
    this.root.addEventListener('keydown', event => this.key(event));
  }
  part(name) { return this.root.querySelector(`[data-vpn="${name}"]`); }
  // Returns false when there is nothing to offer, so the caller opens the site.
  offer(address, country, onContinue) {
    const site = this.root && vpnSite(address.trim());
    if (!site) return false;
    this.onContinue = onContinue;
    this.part('site').textContent = site;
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
    this.root.hidden = false;
    this.root.querySelector('.vpn-card').focus({preventScroll:true});
    return true;
  }
  close(proceed) {
    if (this.root.hidden) return;
    this.root.hidden = true;
    document.getElementById('go').focus({preventScroll:true});
    if (proceed) this.onContinue();
  }
  key(event) {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); this.close(true); return; }
    if (event.key !== 'Tab') return;
    // Keep keyboard focus inside the open pop-up.
    const items = [...this.root.querySelectorAll('a[href],button')];
    const edge = event.shiftKey ? items[0] : items.at(-1), active = document.activeElement;
    if (active === edge || (event.shiftKey && !items.includes(active))) {
      event.preventDefault();
      (event.shiftKey ? items.at(-1) : items[0]).focus();
    }
  }
}
