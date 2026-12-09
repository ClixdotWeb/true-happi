// Checkout page. Reads the basket the shop saved in localStorage. There is no payment or order service yet:
// "Place order" only validates the form and shows a clearly marked demo confirmation.
const PRODUCTS = {
  mix: { name: 'Happi Mix', price: 299, img: 'assets/box-mix.webp' }, // DEMO price, same as the shop page
  yum: { name: 'Happi Yum', price: 349, img: 'assets/box-yum.webp' },
};
const KEY = 'truehappi-cart';
const $ = (s) => document.querySelector(s);
const rupees = (n) => '₹' + n.toLocaleString('en-IN');

let cart = { mix: 0, yum: 0 };
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  for (const id in cart) cart[id] = Math.max(0, Math.floor(saved?.[id]) || 0);
} catch { /* start empty */ }

function render() {
  const ids = Object.keys(cart).filter((id) => cart[id] > 0);
  const total = ids.reduce((n, id) => n + PRODUCTS[id].price * cart[id], 0);
  $('#empty').hidden = ids.length > 0;
  $('#grid').hidden = ids.length === 0;
  $('#lines').innerHTML = ids.map((id) => {
    const p = PRODUCTS[id];
    return `<li><img src="${p.img}" alt="">
      <span class="info">${p.name}<small>${rupees(p.price)} each</small></span>
      <button type="button" data-step="-1" data-id="${id}" aria-label="Remove one ${p.name}">−</button>
      <b class="qty">${cart[id]}</b>
      <button type="button" data-step="1" data-id="${id}" aria-label="Add one ${p.name}">+</button></li>`;
  }).join('');
  $('#sub').textContent = rupees(total);
  $('#tot').textContent = rupees(total);
  try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch { /* ignore */ }
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-step]');
  if (!b) return;
  cart[b.dataset.id] = Math.max(0, cart[b.dataset.id] + Number(b.dataset.step));
  render();
});

const form = $('#form'), err = $('#error');
const RULES = {
  name: (v) => v.trim().length >= 2 || 'Please enter your full name.',
  phone: (v) => /^[6-9]\d{9}$/.test(v.replace(/[\s-]/g, '')) || 'Please enter a 10-digit mobile number.',
  email: (v) => !v.trim() || /^\S+@\S+\.\S+$/.test(v.trim()) || 'Please check the email address.',
  addr: (v) => v.trim().length >= 5 || 'Please enter your house, street and area.',
  city: (v) => v.trim().length >= 2 || 'Please enter your city.',
  state: (v) => v.trim().length >= 2 || 'Please enter your state.',
  pin: (v) => /^\d{6}$/.test(v.trim()) || 'Please enter a 6-digit PIN code.',
};
form.addEventListener('submit', (e) => {
  e.preventDefault();
  let first = null, msg = '';
  for (const [id, rule] of Object.entries(RULES)) {
    const input = form.elements[id], r = rule(input.value);
    input.setAttribute('aria-invalid', r === true ? 'false' : 'true');
    if (r !== true && !first) { first = input; msg = r; }
  }
  if (first) { err.textContent = msg; err.hidden = false; first.focus(); return; }
  err.hidden = true;
  $('#doneName').textContent = `Thanks, ${form.elements.name.value.trim()}.`;
  form.closest('#grid').hidden = true;
  $('#done').hidden = false;
  $('#done').scrollIntoView({ block: 'start' });
});
form.addEventListener('input', (e) => e.target.setAttribute('aria-invalid', 'false'));
render();
