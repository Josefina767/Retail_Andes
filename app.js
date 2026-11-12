const products=[
{
  id:'refri',name:'Refrigerador No Frost 350L',price:389990,emoji:'🧊',stock: {
    'Providencia':4,'Valparaíso':0,'Concepción':2,'Centro de Distribución':12
  }
  ,desc:'Refrigerador No Frost de 350 litros, eficiencia energética A+, sistema de enfriamiento uniforme.'
}
,
{
  id:'tv',name:'Smart TV 55” 4K',price:329990,emoji:'📺',stock: {
    'Providencia':0,'Valparaíso':3,'Concepción':1,'Centro de Distribución':8
  }
  ,desc:'Smart TV 4K UHD de 55 pulgadas con acceso a tus aplicaciones favoritas.'
}
,
{
  id:'ollas',name:'Set Ollas Antiadherentes',price:45990,emoji:'🍳',stock: {
    'Providencia':8,'Valparaíso':5,'Concepción':3,'Centro de Distribución':20
  }
  ,desc:'Set de cocina antiadherente, práctico y durable para el uso diario.'
}
,
{
  id:'sofa',name:'Sofá 3 Cuerpos Gris',price:219990,emoji:'🛋️',stock: {
    'Providencia':0,'Valparaíso':0,'Concepción':0,'Centro de Distribución':3
  }
  ,desc:'Sofá de tres cuerpos con tapiz gris. Disponibilidad desde el centro de distribución.'
}
];
const fmt=n=>'$'+Math.round(n).toLocaleString('es-CL');
let cart=JSON.parse(localStorage.getItem('andes-cart')||'[]');
let currentProduct='refri';
let delivery='pickup';
function persist() {
  localStorage.setItem('andes-cart',JSON.stringify(cart));
  document.getElementById('cart-count').textContent=cart.reduce((a,x)=>a+x.qty,0)
}
function go(id) {
  document.querySelectorAll('.screen').forEach(x=>x.classList.toggle('active',x.id===id));
  if(id==='pdp')renderPdp();
  if(id==='cart')renderCart();
  if(id==='checkout')renderCheckout();
  window.scrollTo( {
    top:0,behavior:'smooth'
  }
  )
}
function renderHome(filter='') {
  let grid=document.getElementById('product-grid');
  grid.innerHTML=products.filter(p=>p.name.toLowerCase().includes(filter.toLowerCase())).map(p=>`<article class="card"><div class="art" aria-hidden="true">${p.emoji}</div><div class="cardbody"><h3>${p.name}</h3><div class="price">${fmt(p.price)}</div><div class="stock">● ${Object.values(p.stock).filter(n=>n>0).length} ubicaciones con stock</div><button class="btn" onclick="openProduct('${p.id}')">Ver producto</button></div></article>`).join('')||'<p>No encontramos productos con ese nombre. Prueba con otra búsqueda.</p>'
}
function openProduct(id) {
  currentProduct=id;
  delivery='pickup';
  go('pdp')
}
function renderPdp() {
  let p=products.find(x=>x.id===currentProduct);
  document.getElementById('pdp').innerHTML=`<p class="crumb"><a href="#" onclick="go('home')">Inicio</a> / Catálogo / ${p.name}</p><div class="pdp"><div class="art">${p.emoji}</div><div><span class="tag">Stock referencial</span><h1>${p.name}</h1><div class="price">${fmt(p.price)}</div><p class="muted">${p.desc}</p><h3>Disponibilidad por ubicación</h3><div class="stock-list">${Object.entries(p.stock).map(([l,n])=>`<div class="stock-item"><b>${l}</b>${n?`${n} unidades`:'Sin stock'}</div>`).join('')}</div><h3>¿Cómo quieres recibirlo?</h3><div class="choice-row"><button class="choice ${delivery==='pickup'?'selected':''}" onclick="setDelivery('pickup')">🏬 Retiro en tienda</button><button class="choice ${delivery==='ship'?'selected':''}" onclick="setDelivery('ship')">🚚 Despacho a domicilio</button></div>${delivery==='pickup'?`<div class="field"><label for="store">Tienda de retiro</label><select id="store">${Object.entries(p.stock).filter(([l,n])=>l!=='Centro de Distribución'&&n>0).map(([l])=>`<option>${l}</option>`).join('')||'<option disabled>Sin tiendas disponibles</option>'}</select></div>`:`<div class="field"><label for="address">Comuna de despacho</label><select id="address"><option>Providencia</option><option>Santiago Centro</option><option>Valparaíso</option><option>Concepción</option></select><small class="muted">Costo y plazo simulados se calculan en el carro.</small></div>`}<div class="field"><label for="quantity">Cantidad</label><input id="quantity" class="qty" type="number" min="1" max="10" value="1"></div><button class="btn" onclick="addCart('${p.id}')">Agregar al carro</button></div></div>`
}
function setDelivery(x) {
  delivery=x;
  renderPdp()
}
function addCart(id) {
  let p=products.find(x=>x.id===id),qty=Math.max(1,Math.min(10,parseInt(document.getElementById('quantity').value)||1));
  let where=delivery==='pickup'?document.getElementById('store')?.value:'Domicilio · '+document.getElementById('address')?.value;
  if(delivery==='pickup'&&!where) {
    toast('Por ahora no hay unidades para retirar en una tienda. Puedes elegir despacho.');
    return
  }
  let item=cart.find(x=>x.id===id&&x.delivery===delivery&&x.where===where);
  if(item)item.qty+=qty;
  else cart.push( {
    id,qty,delivery,where
  }
  );
  persist();
  toast('Listo, agregamos el producto a tu carro.');
  go('cart')
}
function totals() {
  let subtotal=cart.reduce((a,x)=>a+products.find(p=>p.id===x.id).price*x.qty,0);
  let shipping=cart.some(x=>x.delivery==='ship')?4990:0;
  return {
    subtotal,shipping,total:subtotal+shipping
  }
}
function renderCart() {
  let el=document.getElementById('cart-content');
  if(!cart.length) {
    el.innerHTML='<div class="panel empty"><h2>Todavía no tienes productos en el carro</h2><p class="muted">Cuando encuentres algo que te guste, agrégalo aquí.</p><button class="btn" onclick="go(\'home\')">Seguir vitrineando</button></div>';
    return
  }
  let t=totals();
  el.innerHTML=`<div class="cols"><div class="panel">${cart.map((x,i)=>{let p=products.find(y=>y.id===x.id);return`<div class="cartrow"><div class="miniart">${p.emoji}</div><div><b>${p.name}</b><div class="muted">${x.delivery==='pickup'?'Retiro':'Despacho'} · ${x.where}</div><label class="muted">Cantidad <input class="qty" type="number" min="1" max="10" value="${x.qty}" onchange="changeQty(${i},this.value)"></label></div><b>${fmt(p.price*x.qty)}</b><button class="btn danger remove" onclick="removeItem(${i})">Quitar</button></div>`}).join('')}<button class="btn secondary" onclick="go('home')">Seguir comprando</button></div><aside class="panel"><h2>Resumen</h2><div class="sumrow"><span>Subtotal</span><b>${fmt(t.subtotal)}</b></div><div class="sumrow"><span>Despacho</span><b>${t.shipping?fmt(t.shipping):'Gratis'}</b></div><div class="sumrow total"><span>Total</span><span>${fmt(t.total)}</span></div><button class="btn full" onclick="go('checkout')">Ir a pagar</button></aside></div>`
}
function changeQty(i,v) {
  cart[i].qty=Math.max(1,Math.min(10,parseInt(v)||1));
  persist();
  renderCart()
}
function removeItem(i) {
  cart.splice(i,1);
  persist();
  renderCart()
}
function renderCheckout() {
  let el=document.getElementById('checkout-content');
  if(!cart.length) {
    el.innerHTML='<div class="panel empty"><p>Agrega productos antes de continuar.</p><button class="btn" onclick="go(\'home\')">Ir al catálogo</button></div>';
    return
  }
  let t=totals();
  el.innerHTML=`<div class="cols"><form class="panel" id="checkout-form"><h2>Datos del comprador</h2><div class="field"><label for="fullname">Nombre completo</label><input id="fullname" autocomplete="name" required placeholder="Nombre y apellido"></div><div class="field"><label for="email">Correo electrónico</label><input id="email" type="email" autocomplete="email" required placeholder="nombre@correo.cl"></div><div class="field"><label for="phone">Teléfono</label><input id="phone" type="tel" autocomplete="tel" required placeholder="+56 9 1234 5678"></div><h2>Pago</h2><div class="pay-choice">🔒 Webpay · Pago seguro simulado</div><p class="muted">Este prototipo no solicita ni procesa datos de tarjetas. Al confirmar se mostrará un resultado de pago simulado.</p><button class="btn" type="submit">Confirmar y pagar ${fmt(t.total)}</button></form><aside class="panel"><h2>Tu pedido</h2>${cart.map(x=>{let p=products.find(y=>y.id===x.id);return`<div class="sumrow"><span>${p.name} × ${x.qty}</span><b>${fmt(p.price*x.qty)}</b></div><small class="muted">${x.delivery==='pickup'?'Retiro':'Despacho'} · ${x.where}</small>`}).join('<hr>')}<div class="sumrow"><span>Subtotal</span><b>${fmt(t.subtotal)}</b></div><div class="sumrow"><span>Despacho</span><b>${t.shipping?fmt(t.shipping):'Gratis'}</b></div><div class="sumrow total"><span>Total</span><b>${fmt(t.total)}</b></div></aside></div>`;
  document.getElementById('checkout-form').addEventListener('submit',finishOrder)
}
function finishOrder(e) {
  e.preventDefault();
  let name=document.getElementById('fullname').value.trim();
  cart=[];
  persist();
  document.getElementById('checkout').innerHTML=`<div class="panel empty"><div style="font-size:56px">✅</div><h1>¡Listo! La compra de prueba salió bien</h1><p>Gracias, ${name}. Tu pedido de demostración quedó confirmado.</p><p class="muted">En una compra real, Webpay confirmaría el pago de forma segura.</p><button class="btn" onclick="go('home')">Volver al inicio</button></div>`;
  document.querySelectorAll('.screen').forEach(x=>x.classList.toggle('active',x.id==='checkout'));
  window.scrollTo( {
    top:0,behavior:'smooth'
  }
  )
}
function toast(s) {
  let e=document.getElementById('toast');
  e.textContent=s;
  e.style.display='block';
  setTimeout(()=>e.style.display='none',2300)
}
document.getElementById('search').addEventListener('input',e=>renderHome(e.target.value));
renderHome();
persist();
