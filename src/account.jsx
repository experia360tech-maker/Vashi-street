import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { clearAdmin, clearCart, login, logout, notify, replaceAccounts, replaceCart, replaceOrders, replaceWishlist, replaceVendors, saveAccount, saveOrderRequest, upsertOrder } from './store.js';
import { endpoints, mapCart, mapOrder, setApiToken, unwrapResource } from './api.js';
import Brand from './Brand.jsx';
import { money } from './accountShared.jsx';
export { money, AddressFields, addressFields } from './accountShared.jsx';
export function PasswordField({label='Password',name='password',autoComplete='new-password'}) {
  const [visible,setVisible] = useState(false);
  return <label><span className="required-label-text">{label} <span className="required-mark" aria-hidden="true">*</span></span><span className="password-field"><svg className="auth-input-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/></svg><input className="form-control" name={name} type={visible?'text':'password'} required minLength={6} autoComplete={autoComplete}/>
    <button type="button" className="password-visibility" aria-label={(visible?'Hide ':'Show ')+label.toLowerCase()} title={visible?'Hide password':'Show password'} onClick={()=>setVisible(!visible)}><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2.2 12s3.4-6.2 9.8-6.2S21.8 12 21.8 12 18.4 18.2 12 18.2 2.2 12 2.2 12Z"/><circle cx="12" cy="12" r="3.1"/>{!visible&&<path d="m3 3 18 18"/>}</svg></button></span></label>;
}

export function AuthPage({go,dispatch,role='customer',initialMode='login',destination}) {
  const guestCart=useSelector(state=>state.cart.items);
  const [error,setError] = useState('');
  const [recovery,setRecovery] = useState(null);
  const registering = initialMode === 'register';
  const resetting = initialMode === 'reset';
  const vendor = role === 'vendor';
  const base = role === 'customer' ? '' : '/'+role;
  const target = destination || (vendor?'/vendor':role==='admin'?'/admin':'/profile');
  const loginPath = base+'/login';
  const complete = async (account,token,remember) => {
    setApiToken(token);
    if(account.role==='customer'&&guestCart.length){try{const merged=await endpoints.cart.merge({items:guestCart.map(line=>({product_id:Number(line.productId),quantity:line.qty}))});dispatch(replaceCart(mapCart(merged)));}catch(err){dispatch(notify({type:'error',message:`Signed in, but bag sync failed: ${err.message}`}));}}
    dispatch(login({account,token,remember}));
    dispatch(notify('Welcome, '+account.name));
    go(target);
  };

  async function submit(event) {
    event.preventDefault();
    setError('');
    const data = new FormData(event.currentTarget);
    const fields = Object.fromEntries(data);
    const email = String(fields.email || fields.identity || '').trim().toLowerCase();
    if (initialMode === 'forgot') {
      try { await endpoints.auth.forgot({email}); dispatch(notify('If that account exists, password reset instructions have been sent.')); }
      catch (err) { setError(err.message); }
      return;
    }
    if(resetting){if(fields.password!==fields.confirm)return setError('The passwords must match.');const token=new URLSearchParams(location.search).get('token');if(!token)return setError('The reset link is missing its token.');try{await endpoints.auth.reset({token,email,password:fields.password,password_confirmation:fields.confirm});dispatch(notify('Password updated. Sign in again.'));go(loginPath)}catch(err){setError(err.message)}return}
    if (registering) {
      if (fields.password !== fields.confirm) return setError('The passwords must match.');
      if (!fields.name.trim()) return setError('Enter your full name.');
      const [first_name,...rest]=fields.name.trim().split(/\s+/);
      const body={first_name,last_name:rest.join(' '),email,phone:fields.phone,password:fields.password,password_confirmation:fields.confirm};
      if(vendor) Object.assign(body,{business_name:fields.business,business_phone:fields.business_phone||fields.phone,tax_number:fields.tax_number,address_line:fields.address,city:fields.city,state:fields.state,postal_code:fields.postal_code});
      try { await (vendor?endpoints.auth.vendorRegister(body):endpoints.auth.register(body)); dispatch(notify(vendor?'Vendor application submitted.':'Account created. Sign in to continue.')); go(loginPath); }
      catch(err){setError(err.message);}
      return;
    }
    try {
      const session=await endpoints.auth.login({email,password:fields.password,panel:role==='customer'?'website':role});
      const apiUser=session.user||{};
      const account={...apiUser,id:apiUser.id,name:[apiUser.first_name,apiUser.last_name].filter(Boolean).join(' ')||apiUser.name||email,email:apiUser.email||email,role:role==='admin'?'admin':role};
      await complete(account,session.token,Boolean(fields.remember));
    } catch(err) { setError(err.message); }
  }

  const roleLabel=role==='admin'?'Admin':vendor?'Vendor':'Customer';
  const title = resetting?'Reset password':recovery?'Reset password':initialMode==='forgot'?'Forgot password':registering?(vendor?'Open your shop':'Create your account'):`${roleLabel} Sign In`;
  const storyTitle=<>Vashistreet<br/>{roleLabel} <i>Portal</i></>;
  const storyText=role==='admin'?'Manage your marketplace, products, orders and growth — all in one place.':vendor?'Manage your products, fulfill orders and grow your independent shop.':'Shop your favourites, track orders and manage your account in one place.';
  const panelDescription=role==='admin'?'Access your admin dashboard and manage your store.':vendor?'Access your vendor studio and manage products and orders.':'Sign in to view your orders, wishlist and saved addresses.';
  const capabilities=role==='admin'?[['◇','Manage','Products'],['▤','Track','Orders'],['▥','Monitor','Sales']]:vendor?[['◇','Manage','Products'],['▤','Track','Orders'],['▥','Grow','Your shop']]:[['▤','Track','Orders'],['♡','Save','Favourites'],['♙','Manage','Account']];
  return <main className={`auth-page auth-page-${role}`} style={{'--auth-background-image':`url("${import.meta.env.BASE_URL}auth-fashion-backdrop.png")`}}><div className="auth-story"><span className="kicker">{role==='admin'?'MARKETPLACE CONTROL':vendor?'VENDOR PORTAL':'WELCOME BACK'}</span><h1>{storyTitle}</h1><span className="auth-story-rule"/><p>{storyText}</p></div>
    <div className="auth-panel"><Brand className="auth-brand-mark brand-mark" centered />
    <h2>{title}</h2><p className="auth-panel-description">{initialMode==='forgot'?'We’ll email a reset link if the account exists.':panelDescription}</p>{initialMode==='login'&&<span className="auth-security-pill">♢ &nbsp; Secure {roleLabel.toLowerCase()} access</span>}
    <form className="auth-form" onSubmit={submit} key={recovery?'reset':initialMode}>
      {registering && <><label>{vendor?'Owner name':'Full name'}<input name="name" required autoComplete="name"/></label><label>Mobile number<input name="phone" type="tel" required pattern="[+]?[0-9 ]{8,16}"/></label></>}
      {!recovery && <label>Email address<span className="auth-input-shell"><svg className="auth-input-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></svg><input name={registering||resetting||initialMode==='forgot'||role!=='customer'?'email':'identity'} type="email" required autoComplete="email" placeholder="Enter your email address" defaultValue={new URLSearchParams(location.search).get('email')||''}/></span></label>}
      {vendor && registering && <><label>Business name<input name="business" required/></label><label>Business phone<input name="business_phone" type="tel" required/></label><label>Tax number<input name="tax_number" required/></label><label>Business address<textarea name="address" required/></label><div className="field-grid"><label>City<input name="city" required/></label><label>State<input name="state" required/></label><label>Postal code<input name="postal_code" required/></label></div></>}
      {initialMode!=='forgot' && <PasswordField autoComplete={registering||resetting?'new-password':'current-password'}/>}
      {(registering||recovery||resetting) && <PasswordField name="confirm" label="Confirm password"/>}
      {registering && <label className="checkbox-label"><input type="checkbox" required/> I accept the terms.</label>}
      {initialMode==='login' && <><label className="checkbox-label"><input type="checkbox" name="remember"/> Remember me</label><button className="plain-link" type="button" onClick={()=>go(base+'/forgot-password')}>Forgot password?</button></>}
      {error&&<p className="form-error" role="alert">{error}</p>}
      <button className="dark-button full">{registering?(vendor?'Submit application':'Create account'):resetting||recovery?'Save new password':initialMode==='forgot'?'Continue to reset':'Sign in'}</button>
    </form>
    <div className="flow-actions auth-flow-actions">{initialMode!=='login' && <button className="plain-link" onClick={()=>go(loginPath)}>Back to sign in</button>}{initialMode==='login' && role!=='admin' && <button className="plain-link" onClick={()=>go(base+'/register')}>{vendor?'Register as a vendor':'Create an account'}</button>}</div><div className="auth-secure-note"><span aria-hidden="true">♢</span> &nbsp; Your account is protected with industry-standard security and encryption.</div><div className="auth-capabilities">{capabilities.map(([icon,verb,label])=><span key={label}><i aria-hidden="true">{icon}</i><b>{verb}</b>{label}</span>)}</div></div>

  </main>;
}

export function readFile(file) {
  return new Promise((resolve,reject)=>{
    const reader = new FileReader();
    reader.onload = ()=>resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
export function RegistrationResult({go,vendor=false}) {
  const application = new URLSearchParams(location.search).get('application');
  return <main className="confirmation-page"><div className="confirmation-mark">✓</div><h1>{vendor?'Application submitted':'Account created'}</h1><p>{vendor?'Your application is ready for marketplace review.':'Sign in to open your customer dashboard.'}</p><div className="flow-actions centered">{vendor&&<button className="dark-button" onClick={()=>go('/vendor/status?application='+encodeURIComponent(application||''))}>View application status</button>}<button className="dark-button" onClick={()=>go(vendor?'/vendor/login':'/login')}>Sign in</button></div></main>;
}
export function EmailVerifiedPage({go,id,hash}) {
  const [status,setStatus]=useState(new URLSearchParams(location.search).get('status')||'checking');
  useEffect(()=>{if(!id||!hash||status!=='checking')return;let active=true;(async()=>{try{await endpoints.auth.verifyEmail(id,hash,location.search);if(active)setStatus('success')}catch{if(active)setStatus('invalid')}})();return()=>{active=false}},[id,hash,status]);
  const valid=status==='success';
  return <main className="confirmation-page"><div className="confirmation-mark">{status==='checking'?'…':valid?'✓':'!'}</div><h1>{status==='checking'?'Checking verification link':valid?'Email verified':'Verification link unavailable'}</h1><p>{status==='checking'?'Please wait while the link is checked.':valid?'Your email address is confirmed.':'This verification link is invalid or expired. Sign in and request another link.'}</p><button className="dark-button" onClick={()=>go('/login')}>Sign in</button></main>;
}
export function VendorStatus({go,dispatch,vendor}) {
  const vendors = useSelector(s=>s.vendors.items);
  const application = vendor || vendors.find(v=>v.id===new URLSearchParams(location.search).get('application'));
  const status = application?.status;
  const title = {pending:'Application pending',approved:'Application approved',rejected:'Application rejected',suspended:'Account suspended'}[status] || 'Application status';
  return <main className="pending-page"><span className="kicker">SELLER APPLICATION</span><h1>{title}</h1><p>{application?.name || 'Sign in as a vendor to view your application.'}</p>
    {status==='pending'&&<p>Your application is awaiting marketplace review.</p>}
    {status==='approved'&&<p>Your seller studio is ready.</p>}
    {['rejected','suspended'].includes(status)&&<p>{application.reason||'Contact marketplace support for review details.'}</p>}
    <div className="flow-actions centered"><button className="dark-button" onClick={()=>go(status==='approved'?'/vendor':'/vendor/login')}>{status==='approved'?'Open seller studio':'Vendor sign in'}</button>{vendor&&<button className="plain-link" onClick={()=>{dispatch(logout());go('/')}}>Sign out</button>}</div>
  </main>;
}
export function OrderDetail({order,go,dispatch,mode}) {
  const catalog = useSelector(s=>s.products.items);
  const [message,setMessage] = useState('');
  const [error,setError] = useState('');
  const [returnLine,setReturnLine] = useState('');
  useEffect(()=>{if(!order?.id)return;let active=true;(async()=>{try{const full=mapOrder(unwrapResource(await endpoints.orders.show(order.id)));if(active)dispatch(upsertOrder({...order,...full,customerId:order.customerId}))}catch{}})();return()=>{active=false}},[order?.id,dispatch]);
  if (!order) return <section className="empty-state"><h2>Order unavailable</h2><button className="dark-button" onClick={()=>go('/profile')}>Back to your account</button></section>;
  const steps = ['Processing','Confirmed','Shipped','Delivered'];
  const request = mode==='return'?'Return':'Cancellation';
  const eligible = !order.request && (mode==='return'?order.status==='Delivered':['Processing','Packed'].includes(order.status));
  return <section className="dash-card"><div className="dash-card-heading"><h2>{mode==='track'?'Track order':mode==='return'||mode==='cancel'?request+' request':'Order details'} · {order.id}</h2><button onClick={()=>go('/profile')}>All orders</button></div>
    <p>{order.date} · {order.status}</p>
    {mode==='track' && order.status!=='Cancelled' && <ol className="tracking-steps">{steps.map((step,index)=><li key={step}>{index<=steps.indexOf(order.status)?'✓ ':''}{step}</li>)}</ol>}
    {order.lines.map((line,index)=><div className="flow-row" key={index}><span>{line.title||catalog.find(p=>p.id===line.productId)?.title} {line.variant} × {line.qty}{line.tracking_number&&<small> · {line.carrier} {line.tracking_number}</small>}</span><b>{money(line.price*line.qty)}</b></div>)}
    {order.delivery && <p>Deliver to {order.delivery.address}, {order.delivery.city}, {order.delivery.state} {order.delivery.pin} · {order.shipping} · {order.payment}</p>}
    <p><b>Total {money(order.total)}</b></p>
    {order.request&&<p>{order.request.type} request · {order.request.status}{order.request.refund?' · Refund '+order.request.refund:''}</p>}
    {['return','cancel'].includes(mode)&&eligible&&<form className="auth-form" onSubmit={async event=>{event.preventDefault();if(!message.trim())return;setError('');try{if(mode==='cancel')await endpoints.orders.cancel(order.id,{reason:message.trim()});else {const item=order.lines.find(line=>String(line.orderItemId)===returnLine)||order.lines.find(line=>line.orderItemId);if(!item)throw new Error('This order has no returnable delivered line.');await endpoints.returns.create({order_item_id:item.orderItemId,reason:message.trim()});}dispatch(notify(request+' request submitted'));go('/profile/orders/'+order.id);}catch(err){setError(err.message)}}}>{mode==='return'&&<label>Order item<select value={returnLine} onChange={event=>setReturnLine(event.target.value)}>{order.lines.filter(line=>line.orderItemId).map(line=><option key={line.orderItemId} value={line.orderItemId}>{line.title} × {line.qty}</option>)}</select></label>}<label>Reason<textarea value={message} required onChange={event=>setMessage(event.target.value)}/></label>{error&&<p className="form-error" role="alert">{error}</p>}<button className="dark-button">Submit request</button></form>}
    <div className="flow-actions"><button className="plain-link" onClick={()=>go('/profile/orders/'+order.id+'/track')}>Track order</button><button className="plain-link" onClick={async()=>{try{const blob=await endpoints.orders.invoice(order.id);window.open(URL.createObjectURL(blob),'_blank','noopener')}catch(err){setError(err.message)}}}>Invoice ↗</button>{!order.request&&['Processing','Confirmed'].includes(order.status)&&<button className="plain-link" onClick={()=>go('/profile/orders/'+order.id+'/cancel')}>Request cancellation</button>}{!order.request&&order.status==='Delivered'&&<button className="plain-link" onClick={()=>go('/profile/orders/'+order.id+'/return')}>Request return</button>}</div>{error&&<p className="form-error" role="alert">{error}</p>}
  </section>;
}
export function AccountTools({go,dispatch,user,account,orders=[],selectedOrder,orderMode}) {
  const [tab,setTab]=useState(selectedOrder?'My Orders':'My Profile');
  const [editing,setEditing]=useState(null);
  const [error,setError]=useState('');
  const [activity,setActivity]=useState({history:[],reviews:[],returns:[],eligible:[]});
  const products=useSelector(state=>state.products.items);
  const wishlist=useSelector(state=>state.wishlist.ids);
  const addresses=account.addresses||[];
  const tabs=['My Profile','My Orders','My Addresses','Wishlist','My Reviews','Activity','Account Settings'];
  useEffect(()=>{if(!['My Reviews','Activity'].includes(tab))return;let active=true;(async()=>{try{const [reviews,returns,eligible,history]=await Promise.all([endpoints.reviews.mine(),endpoints.returns.list(),endpoints.reviews.eligible(),endpoints.history.list('?limit=20')]);if(active)setActivity({history:history.data||[],reviews:reviews.data||[],returns:returns.data||[],eligible:eligible.data||[]})}catch(err){if(active)setError(err.message)}})();return()=>{active=false}},[tab]);
  async function refreshAddresses(){try{const rows=(await endpoints.addresses.list())?.data||[];dispatch(saveAccount({id:user.id,addresses:rows.map(address=>({...address,name:address.full_name||'',address:address.address_line1||'',pin:address.postal_code||''}))}));}catch(err){setError(err.message)}}
  async function signOut(){try{await endpoints.auth.logout()}catch{}setApiToken(undefined);dispatch(logout());dispatch(clearCart());dispatch(clearAdmin());dispatch(replaceWishlist([]));dispatch(replaceOrders([]));dispatch(replaceAccounts([]));dispatch(replaceVendors([]));go('/')}
  async function saveProfile(event){event.preventDefault();const values=Object.fromEntries(new FormData(event.currentTarget));const [first_name,...rest]=values.name.trim().split(/\s+/);try{const result=unwrapResource(await endpoints.profile.update({first_name,last_name:rest.join(' ')}));dispatch(saveAccount({id:user.id,...mapAccount(result.user||result)}));dispatch(notify('Account updated'));}catch(err){setError(err.message)}}
  async function saveAddress(event){event.preventDefault();const values=Object.fromEntries(new FormData(event.currentTarget));const payload={label:values.label||undefined,full_name:values.name,phone:values.phone,address_line1:values.address,address_line2:values.address_line2||undefined,landmark:values.landmark||undefined,city:values.city,state:values.state,postal_code:values.pin,country:values.country||undefined,is_default:values.is_default==='on'};try{if(editing.id)await endpoints.addresses.update(editing.id,payload);else await endpoints.addresses.create(payload);await refreshAddresses();setEditing(null)}catch(err){setError(err.message)}}
  return <div className="customer-account-layout">
    <aside className="customer-account-sidebar"><div className="customer-identity"><div className="account-initial" aria-hidden="true">{user.name?.trim()?.[0]?.toUpperCase()||'V'}</div><b>{user.name}</b><span>{user.email}</span></div><nav aria-label="Account sections">{tabs.map((name,index)=><button key={name} className={tab===name?'active':''} aria-current={tab===name?'page':undefined} onClick={()=>{setTab(name);setError('')}}><span aria-hidden="true">{['♙','▣','⌂','♡','☆','◷','⚙'][index]}</span>{name}</button>)}</nav><button className="account-signout btn btn-outline-danger" onClick={signOut}>↪ &nbsp; Log out</button></aside>
    <section className="customer-account-content"><div className="account-content-heading"><div><span className="kicker">YOUR VASHISTREET</span><h2>{selectedOrder?'Order details':tab}</h2></div>{tab==='My Profile'&&!selectedOrder&&<button className="btn btn-outline-primary" onClick={()=>document.getElementById('customer-profile-name')?.focus()}>✎ &nbsp; Edit profile</button>}</div>
      {selectedOrder?<OrderDetail order={selectedOrder} go={go} dispatch={dispatch} mode={orderMode}/>:<>
      {tab==='My Profile'&&<div className="account-card-grid"><section className="account-info-card"><h3><span aria-hidden="true">♙</span> Personal information</h3><form className="account-profile-form" onSubmit={saveProfile}><label>Full name<input id="customer-profile-name" className="form-control" name="name" defaultValue={user.name} required pattern=".*\\S.*"/></label><label>Email address<input className="form-control" value={user.email} readOnly/></label><label>Mobile number<input className="form-control" value={user.phone||''} readOnly/></label>{user.date_of_birth&&<label>Date of birth<input className="form-control" value={user.date_of_birth} readOnly/></label>}{user.gender&&<label>Gender<input className="form-control" value={user.gender} readOnly/></label>}{!user.email_verified_at&&<button type="button" className="btn btn-link account-verify" onClick={async()=>{try{await endpoints.auth.resendEmail();dispatch(notify('Verification email sent.'))}catch(err){setError(err.message)}}}>Resend verification email</button>}{error&&<p className="form-error" role="alert">{error}</p>}<button className="btn btn-primary" type="submit">Save profile</button></form></section>
        <section className="account-info-card"><h3><span aria-hidden="true">⌂</span> Saved addresses <button className="btn btn-link" onClick={()=>{setTab('My Addresses');setEditing({})}}>+ Add address</button></h3>{addresses.length?addresses.slice(0,2).map(address=><article className="saved-address-row" key={address.id}><div><b>{address.label||'Address'} {address.is_default&&<small>Default</small>}</b><p>{address.address_line1}{address.address_line2?`, ${address.address_line2}`:''}, {address.city}, {address.state} {address.postal_code}</p></div><button className="btn btn-outline-secondary btn-sm" onClick={()=>{setTab('My Addresses');setEditing(address)}}>Edit</button></article>):<p className="account-empty">No saved addresses yet.</p>}<button className="btn btn-link" onClick={()=>setTab('My Addresses')}>Manage addresses →</button></section>
        <section className="account-info-card account-recent-orders"><h3><span aria-hidden="true">▣</span> Recent orders <button className="btn btn-link" onClick={()=>setTab('My Orders')}>View all orders →</button></h3>{orders.length?orders.slice(0,3).map(order=><article className="account-order-row" key={order.id}><div><b>#{order.order_number||order.id}</b><span>{order.date} · {order.lines.length} item(s)</span></div><b>{money(order.total)}</b><span className={'status-pill '+order.status.toLowerCase()}>{order.status}</span><button className="btn btn-outline-primary btn-sm" onClick={()=>go('/profile/orders/'+order.id)}>View details</button></article>):<p className="account-empty">No orders yet.</p>}</section>
      </div>}
      {tab==='My Orders'&&<section className="account-info-card">{orders.length?orders.map(order=><article className="account-order-row" key={order.id}><div><b>#{order.order_number||order.id}</b><span>{order.date} · {order.lines.length} item(s)</span></div><b>{money(order.total)}</b><span className={'status-pill '+order.status.toLowerCase()}>{order.status}</span><button className="btn btn-outline-primary btn-sm" onClick={()=>go('/profile/orders/'+order.id)}>View details</button></article>):<p className="account-empty">No orders yet.</p>}</section>}
      {tab==='My Addresses'&&<section className="account-info-card"><div className="account-section-actions"><h3><span aria-hidden="true">⌂</span> Saved addresses</h3><button className="btn btn-primary btn-sm" onClick={()=>{setEditing({});setError('')}}>+ Add new address</button></div>{addresses.length?addresses.map(address=><article className="saved-address-row" key={address.id}><div><b>{address.label||'Address'} {address.is_default&&<small>Default</small>}</b><p>{address.full_name} · {address.phone}<br/>{address.address_line1}{address.address_line2?`, ${address.address_line2}`:''}<br/>{address.city}, {address.state} {address.postal_code}</p></div><div className="address-actions"><button className="btn btn-outline-secondary btn-sm" onClick={async()=>{try{const full=unwrapResource(await endpoints.addresses.show(address.id));setEditing({...full,name:full.full_name||'',address:full.address_line1||'',pin:full.postal_code||''})}catch(err){setError(err.message)}}}>Edit</button>{!address.is_default&&<button className="btn btn-outline-secondary btn-sm" onClick={async()=>{try{await endpoints.addresses.setDefault(address.id);await refreshAddresses()}catch(err){setError(err.message)}}}>Set default</button>}<button className="btn btn-outline-danger btn-sm" onClick={async()=>{if(confirm('Delete this saved address?'))try{await endpoints.addresses.remove(address.id);await refreshAddresses();setEditing(null)}catch(err){setError(err.message)}}}>Delete</button></div></article>):<p className="account-empty">No saved addresses yet. Add an address to speed up checkout.</p>}{editing&&<form className="account-address-form" key={editing.id||'new'} onSubmit={saveAddress}><h4>{editing.id?'Edit address':'Add address'}</h4><label>Label<input className="form-control" name="label" defaultValue={editing.label||''}/></label><label>Full name<input className="form-control" name="name" defaultValue={editing.full_name||editing.name||user.name} required/></label><label><span className="required-label-text">Phone <span className="required-mark" aria-hidden="true">*</span></span><input className="form-control" name="phone" defaultValue={editing.phone||user.phone||''} required/></label><label><span className="required-label-text">Address line 1 <span className="required-mark" aria-hidden="true">*</span></span><input className="form-control" name="address" defaultValue={editing.address_line1||editing.address||''} required/></label><label>Address line 2<input className="form-control" name="address_line2" defaultValue={editing.address_line2||''}/></label><label>Landmark<input className="form-control" name="landmark" defaultValue={editing.landmark||''}/></label><label><span className="required-label-text">City <span className="required-mark" aria-hidden="true">*</span></span><input className="form-control" name="city" defaultValue={editing.city||''} required/></label><label><span className="required-label-text">State <span className="required-mark" aria-hidden="true">*</span></span><input className="form-control" name="state" defaultValue={editing.state||''} required/></label><label><span className="required-label-text">Postal code <span className="required-mark" aria-hidden="true">*</span></span><input className="form-control" name="pin" defaultValue={editing.postal_code||editing.pin||''} required/></label><label><span className="required-label-text">Country <span className="required-mark" aria-hidden="true">*</span></span><input className="form-control" name="country" defaultValue={editing.country||'India'} required/></label><label className="account-default-check"><input type="checkbox" name="is_default" defaultChecked={Boolean(editing.is_default)}/> Set as default</label>{error&&<p className="form-error" role="alert">{error}</p>}<button className="btn btn-primary" type="submit">Save address</button><button className="btn btn-outline-secondary" type="button" onClick={()=>setEditing(null)}>Cancel</button></form>}</section>}
      {tab==='Wishlist'&&<section className="account-info-card"><h3><span aria-hidden="true">♡</span> Saved pieces</h3>{wishlist.length?products.filter(product=>wishlist.includes(product.id)).map(product=><article className="account-wish-row" key={product.id}><img src={product.image||''} alt=""/><div><b>{product.title}</b><span>{money(product.price)}</span></div><button className="btn btn-outline-primary btn-sm" onClick={()=>go('/product/'+(product.slug||product.id))}>View piece</button></article>):<p className="account-empty">Your wishlist is empty.</p>}</section>}
      {tab==='My Reviews'&&<section className="account-info-card"><h3><span aria-hidden="true">☆</span> My reviews</h3>{activity.reviews.length?activity.reviews.map(item=><article className="account-review-row" key={item.id}><div><b>{item.product?.name||'Product review'}</b><span>{item.rating} / 5 · {item.comment}</span></div><button className="btn btn-outline-secondary btn-sm" onClick={async()=>{const comment=prompt('Edit review',item.comment);if(comment!==null)try{await endpoints.reviews.update(item.id,{rating:item.rating,title:item.title||'',comment});const result=await endpoints.reviews.mine();setActivity(old=>({...old,reviews:result.data||[]}))}catch(err){setError(err.message)}}}>Edit</button><button className="btn btn-outline-danger btn-sm" onClick={async()=>{if(confirm('Delete this review?'))try{await endpoints.reviews.remove(item.id);setActivity(old=>({...old,reviews:old.reviews.filter(review=>review.id!==item.id)}))}catch(err){setError(err.message)}}}>Delete</button></article>):<p className="account-empty">No reviews yet.</p>}{activity.eligible.length>0&&<p className="account-note">{activity.eligible.length} purchase(s) are eligible for a review.</p>}{error&&<p className="form-error" role="alert">{error}</p>}</section>}
      {tab==='Activity'&&<section className="account-info-card"><h3><span aria-hidden="true">◷</span> Recently viewed</h3>{activity.history.length?activity.history.map(item=><article className="account-review-row" key={item.id}><div><b>{item.name||item.product?.name||'Viewed product'}</b><span>{item.category?.name||item.category_name||''}</span></div><button className="btn btn-outline-secondary btn-sm" onClick={async()=>{try{await endpoints.history.remove(item.id);setActivity(old=>({...old,history:old.history.filter(row=>row.id!==item.id)}))}catch(err){setError(err.message)}}}>Remove</button></article>):<p className="account-empty">No recently viewed products.</p>}<button className="btn btn-link" onClick={async()=>{if(confirm('Clear browsing history?'))try{await endpoints.history.clear();setActivity(old=>({...old,history:[]}))}catch(err){setError(err.message)}}}>Clear history</button><h3 className="account-subheading">Return requests</h3>{activity.returns.length?activity.returns.map(item=><article className="account-review-row" key={item.id}><div><b>Return #{item.id}</b><span>{item.reason} · {item.status}</span></div><b>{money(item.amount)}</b></article>):<p className="account-empty">No return requests.</p>}{error&&<p className="form-error" role="alert">{error}</p>}</section>}
      {tab==='Account Settings'&&<section className="account-info-card"><h3><span aria-hidden="true">⚙</span> Account settings</h3><form className="account-address-form" onSubmit={async event=>{event.preventDefault();const values=Object.fromEntries(new FormData(event.currentTarget));if(values.password!==values.confirm)return setError('The new passwords must match.');try{await endpoints.profile.password({current_password:values.current,password:values.password,password_confirmation:values.confirm});setError('');dispatch(notify('Password changed'));event.currentTarget.reset();}catch(err){setError(err.message)}}}><PasswordField label="Current password" name="current" autoComplete="current-password"/><PasswordField label="New password"/><PasswordField label="Confirm password" name="confirm"/>{error&&<p className="form-error" role="alert">{error}</p>}<button className="btn btn-primary" type="submit">Change password</button></form></section>}
      </>}
    </section>
  </div>;
}
