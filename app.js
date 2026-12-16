const productImages={refri:'assets/refrigerador.jpg',tv:'assets/smart-tv.jpg',ollas:'assets/set-ollas.jpg',sofa:'assets/sofa.jpg'};
const products=[
{
  id:'refri',name:'Refrigerador No Frost 350L',price:389990,emoji:'🧊',image:productImages.refri,stock: {
    'Providencia':4,'Valparaíso':0,'Concepción':2,'Centro de Distribución':12
  }
  ,desc:'Refrigerador No Frost de 350 litros, eficiencia energética A+, sistema de enfriamiento uniforme.'
}
,
{
  id:'tv',name:'Smart TV 55” 4K',price:329990,emoji:'📺',image:productImages.tv,stock: {
    'Providencia':0,'Valparaíso':3,'Concepción':1,'Centro de Distribución':8
  }
  ,desc:'Smart TV 4K UHD de 55 pulgadas con acceso a tus aplicaciones favoritas.'
}
,
{
  id:'ollas',name:'Set Ollas Antiadherentes',price:45990,emoji:'🍳',image:productImages.ollas,stock: {
    'Providencia':8,'Valparaíso':5,'Concepción':3,'Centro de Distribución':20
  }
  ,desc:'Set de cocina antiadherente, práctico y durable para el uso diario.'
}
,
{
  id:'sofa',name:'Sofá 3 Cuerpos Gris',price:219990,emoji:'🛋️',image:productImages.sofa,stock: {
    'Providencia':0,'Valparaíso':0,'Concepción':0,'Centro de Distribución':3
  }
  ,desc:'Sofá de tres cuerpos con tapiz gris. Disponibilidad desde el centro de distribución.'
}
];
const fmt=n=>'$'+Math.round(n).toLocaleString('es-CL');
let supabaseClient=null;
let databaseReady=false;
let cart=JSON.parse(localStorage.getItem('andes-cart')||'[]');
let currentProduct='refri';
let delivery='pickup';
function persist() {
  localStorage.setItem('andes-cart',JSON.stringify(cart));
  document.getElementById('cart-count').textContent=cart.reduce((a,x)=>a+x.qty,0)
}
async function connectDatabase() {
  const config=window.SUPABASE_CONFIG||{};
  if(!window.supabase||!config.url||config.url.includes('TU-PROYECTO')||!config.anonKey||config.anonKey.includes('TU-CLAVE')) return;
  try {
    supabaseClient=window.supabase.createClient(config.url,config.anonKey);
    await refreshInventory();
  } catch(error) {
    console.error('No se pudo conectar con Supabase:',error.message);
    toast('No se pudo conectar con la base de datos. Se muestran datos de demostración.');
  }
}
async function refreshInventory() {
  if(!supabaseClient) return;
  const {data,error}=await supabaseClient.from('products').select('id,name,price,emoji,description,inventory(location,quantity)').eq('active',true).order('id');
  if(error) throw error;
  if(data?.length) {
    products.splice(0,products.length,...data.map(p=>({id:p.id,name:p.name,price:p.price,emoji:p.emoji,image:productImages[p.id]||'',desc:p.description,stock:Object.fromEntries((p.inventory||[]).map(i=>[i.location,i.quantity]))})));
    databaseReady=true;
    renderHome(document.getElementById('search').value);
  }
}
function go(id) {
  document.querySelectorAll('.screen').forEach(x=>x.classList.toggle('active',x.id===id));
  if(id==='home'&&databaseReady) refreshInventory().catch(error=>console.error('No se pudo actualizar el stock:',error.message));
  if(id==='pdp')renderPdp();
  if(id==='cart')renderCart();
  if(id==='checkout')renderCheckout();
  window.scrollTo( {
    top:0,behavior:'smooth'
  }
  )
}
function productImage(p,className='art') {
  const image=p.image?`<img src="${p.image}" alt="${p.name}" onerror="this.hidden=true;this.nextElementSibling.hidden=false">`:'';
  const fallback=`<span class="emoji-fallback"${p.image?' hidden':''}>${p.emoji||''}</span>`;
  return `<div class="${className}">${image}${fallback}</div>`
}
function renderHome(filter='') {
  let grid=document.getElementById('product-grid');
  grid.innerHTML=products.filter(p=>p.name.toLowerCase().includes(filter.toLowerCase())).map(p=>{const units=Object.values(p.stock).reduce((sum,quantity)=>sum+quantity,0);const locations=Object.values(p.stock).filter(quantity=>quantity>0).length;return`<article class="card">${productImage(p)}<div class="cardbody"><h3>${p.name}</h3><div class="price">${fmt(p.price)}</div><div class="stock">● ${units} unidades · ${locations} ubicaciones con stock</div><button class="btn" onclick="openProduct('${p.id}')">Ver producto</button></div></article>`}).join('')||'<p>No encontramos productos con ese nombre. Prueba con otra búsqueda.</p>'
}
function openProduct(id) {
  currentProduct=id;
  delivery='pickup';
  go('pdp')
}
function renderPdp() {
  let p=products.find(x=>x.id===currentProduct);
  document.getElementById('pdp').innerHTML=`<p class="crumb"><a href="#" onclick="go('home')">Inicio</a> / Catálogo / ${p.name}</p><div class="pdp">${productImage(p)}<div><span class="tag">Stock referencial</span><h1>${p.name}</h1><div class="price">${fmt(p.price)}</div><p class="muted">${p.desc}</p><h3>Disponibilidad por ubicación</h3><div class="stock-list">${Object.entries(p.stock).map(([l,n])=>`<div class="stock-item"><b>${l}</b>${n?`${n} unidades`:'Sin stock'}</div>`).join('')}</div><h3>¿Cómo quieres recibirlo?</h3><div class="choice-row"><button class="choice ${delivery==='pickup'?'selected':''}" onclick="setDelivery('pickup')">🏬 Retiro en tienda</button><button class="choice ${delivery==='ship'?'selected':''}" onclick="setDelivery('ship')">🚚 Despacho a domicilio</button></div>${delivery==='pickup'?`<div class="field"><label for="store">Tienda de retiro</label><select id="store">${Object.entries(p.stock).filter(([l,n])=>l!=='Centro de Distribución'&&n>0).map(([l])=>`<option>${l}</option>`).join('')||'<option disabled>Sin tiendas disponibles</option>'}</select></div>`:`<div class="field"><label for="address">Comuna de despacho</label><select id="address"><option>Providencia</option><option>Santiago Centro</option><option>Valparaíso</option><option>Concepción</option></select><small class="muted">Costo y plazo simulados se calculan en el carro.</small></div>`}<div class="field"><label for="quantity">Cantidad</label><input id="quantity" class="qty" type="number" min="1" max="10" value="1"></div><button class="btn" onclick="addCart('${p.id}')">Agregar al carro</button></div></div>`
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
  el.innerHTML=`<div class="cols"><div class="panel">${cart.map((x,i)=>{let p=products.find(y=>y.id===x.id);return`<div class="cartrow">${productImage(p,'miniart')}<div><b>${p.name}</b><div class="muted">${x.delivery==='pickup'?'Retiro':'Despacho'} · ${x.where}</div><label class="muted">Cantidad <input class="qty" type="number" min="1" max="10" value="${x.qty}" onchange="changeQty(${i},this.value)"></label></div><b>${fmt(p.price*x.qty)}</b><button class="btn danger remove" onclick="removeItem(${i})">Quitar</button></div>`}).join('')}<button class="btn secondary" onclick="go('home')">Seguir comprando</button></div><aside class="panel"><h2>Resumen</h2><div class="sumrow"><span>Subtotal</span><b>${fmt(t.subtotal)}</b></div><div class="sumrow"><span>Despacho</span><b>${t.shipping?fmt(t.shipping):'Gratis'}</b></div><div class="sumrow total"><span>Total</span><span>${fmt(t.total)}</span></div><button class="btn full" onclick="go('checkout')">Ir a pagar</button></aside></div>`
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
  el.innerHTML=`<div class="cols"><form class="panel" id="checkout-form"><h2>Datos del comprador</h2><div class="field"><label for="fullname">Nombre completo</label><input id="fullname" autocomplete="name" required placeholder="Nombre y apellido"></div><div class="field"><label for="email">Correo electrónico</label><input id="email" type="email" autocomplete="email" required placeholder="nombre@correo.cl"></div><div class="field"><label for="phone">Teléfono</label><input id="phone" type="tel" autocomplete="tel" required placeholder="+56 9 1234 5678"></div><h2>Pago</h2><div class="pay-choice">🔒 Flow Sandbox · entorno de pruebas</div><p class="muted">Serás redirigido al entorno de pruebas de Flow. Usa allí los datos de prueba habilitados por Flow; no ingreses tarjetas reales.</p><button class="btn" type="submit">Continuar a Flow ${fmt(t.total)}</button></form><aside class="panel"><h2>Tu pedido</h2>${cart.map(x=>{let p=products.find(y=>y.id===x.id);return`<div class="sumrow"><span>${p.name} × ${x.qty}</span><b>${fmt(p.price*x.qty)}</b></div><small class="muted">${x.delivery==='pickup'?'Retiro':'Despacho'} · ${x.where}</small>`}).join('<hr>')}<div class="sumrow"><span>Subtotal</span><b>${fmt(t.subtotal)}</b></div><div class="sumrow"><span>Despacho</span><b>${t.shipping?fmt(t.shipping):'Gratis'}</b></div><div class="sumrow total"><span>Total</span><b>${fmt(t.total)}</b></div></aside></div>`;
  document.getElementById('checkout-form').addEventListener('submit',finishOrder)
}
function finishOrder(e) {
  e.preventDefault();
  if(!supabaseClient||!databaseReady) {
    toast('Conecta la base de datos antes de iniciar el pago de prueba.');
    return;
  }
  let name=document.getElementById('fullname').value.trim();
  const submit=e.submitter;
  submit.disabled=true;
  submit.textContent='Conectando con Flow…';
  supabaseClient.functions.invoke('flow-payment',{body:{action:'create',customer:{name,email:document.getElementById('email').value.trim(),phone:document.getElementById('phone').value.trim()},items:cart.map(x=>({id:x.id,qty:x.qty,delivery:x.delivery,where:x.where}))}}).then(({data,error})=>{
    if(error) throw error;
    if(!data?.url||!data?.token) throw new Error('Flow no devolvió el enlace de pago.');
    window.location.assign(`${data.url}?token=${encodeURIComponent(data.token)}`);
  }).catch(async error=>{
    const message=await paymentErrorMessage(error);
    console.error('No se pudo iniciar el pago de prueba:',{message,status:error?.context?.status||null});
    toast(message,8000);
    submit.disabled=false;
    submit.textContent='Reintentar pago';
  });
  return;
}
async function paymentErrorMessage(error) {
  const response=error?.context;
  if(response&&typeof response.clone==='function') {
    try {
      const payload=await response.clone().json();
      if(typeof payload?.error==='string'&&payload.error.trim()) {
        if(/^Unexpected token ['"]?</.test(payload.error)) return 'Flow Sandbox respondió una página web en lugar de los datos del pago. Revisa la configuración de la función de pago en Supabase.';
        return payload.error;
      }
      if(typeof payload?.message==='string'&&payload.message.trim()) return payload.message;
    } catch {
      try {
        const text=await response.clone().text();
        if(/^<!doctype html|^<html/i.test(text.trim())) return 'El servicio de pago respondió una página web en lugar de datos. Revisa la función flow-payment y su configuración en Supabase.';
        if(text.trim()) return text.trim();
      } catch {}
    }
  }
  return error?.message||'No se pudo iniciar Flow. Revisa la configuración del entorno de pruebas.';
}
async function handleFlowReturn() {
  const token=new URLSearchParams(window.location.search).get('token');
  if(!token||!supabaseClient) return;
  history.replaceState({},document.title,window.location.pathname);
  go('checkout');
  const el=document.getElementById('checkout-content');
  el.innerHTML='<div class="panel empty"><h2>Estamos verificando tu pago</h2><p class="muted">Esperando confirmación segura de Flow Sandbox…</p></div>';
  try {
    const {data,error}=await supabaseClient.functions.invoke('flow-payment',{body:{action:'status',token}});
    if(error) throw error;
    if(data?.status===2&&data?.orderId) {
      try {
        await refreshInventory();
      } catch(stockError) {
        console.error('El pago se aprobó, pero no pudimos refrescar el stock visual:',stockError.message);
      }
      cart=[];persist();
      el.innerHTML=`<div class="panel empty"><div style="font-size:56px">✅</div><h1>Pago aprobado en Flow Sandbox</h1><p>Tu pedido #${data.orderId} quedó registrado.</p><p class="muted">Fue una transacción de prueba; no se realizó un cobro real.</p><button class="btn" onclick="go('home')">Volver al inicio</button></div>`;
    } else {
      el.innerHTML='<div class="panel empty"><h2>El pago aún no está aprobado</h2><p class="muted">Flow informó que la transacción sigue pendiente o fue rechazada. No se registró el pedido como pagado.</p><button class="btn" onclick="go(\'cart\')">Volver al carro</button></div>';
    }
  } catch(error) {
    console.error('No se pudo verificar el resultado del pago:',error.message);
    el.innerHTML='<div class="panel empty"><h2>No pudimos confirmar el pago</h2><p class="muted">Revisa el estado en Flow Sandbox y vuelve a intentar la verificación.</p><button class="btn" onclick="go(\'cart\')">Volver al carro</button></div>';
  }
}
function toast(s,duration=2300) {
  let e=document.getElementById('toast');
  e.textContent=s;
  e.style.display='block';
  clearTimeout(e.hideTimer);
  e.hideTimer=setTimeout(()=>e.style.display='none',duration)
}
document.getElementById('search').addEventListener('input',e=>renderHome(e.target.value));
renderHome();
persist();
connectDatabase().then(handleFlowReturn);


