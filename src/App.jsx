import { Fragment, lazy, memo, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { clearAdmin, clearCart, dismissNotice, login, logout, notify, saveProduct, toggleWishlist, replaceAccounts, replaceCart, replaceCategories, replaceProducts, replaceWishlist, replaceOrders, replaceVendors } from './store.js';
const accountModule=()=>import('./account.jsx');
const AuthPage=lazy(()=>accountModule().then(module=>({default:module.AuthPage})));
const AccountTools=lazy(()=>accountModule().then(module=>({default:module.AccountTools})));
const EmailVerifiedPage=lazy(()=>accountModule().then(module=>({default:module.EmailVerifiedPage})));
const RegistrationResult=lazy(()=>accountModule().then(module=>({default:module.RegistrationResult})));
const VendorStatus=lazy(()=>accountModule().then(module=>({default:module.VendorStatus})));
const CartPage=lazy(()=>import('./checkout.jsx').then(module=>({default:module.CartPage})));
const CheckoutPage=lazy(()=>import('./checkout.jsx').then(module=>({default:module.CheckoutPage})));
const OrderConfirmation=lazy(()=>import('./checkout.jsx').then(module=>({default:module.OrderConfirmation})));
const AdminPortal=lazy(()=>import('./portals.jsx').then(module=>({default:module.AdminPortal})));
const VendorPortal=lazy(()=>import('./portals.jsx').then(module=>({default:module.VendorPortal})));
import { addPiece } from './cartActions.js';
import Brand from './Brand.jsx';
import PolicyPage from './PolicyPage.jsx';
import { endpoints, hasApiConfig, mapAccount, mapAddress, mapCart, mapCategory, mapOrder, mapProduct, setApiToken, unwrapList, unwrapResource } from './api.js';
import './app.css';

const money=n=>'₹'+Number(n||0).toLocaleString('en-IN');
const img=(id,w=700)=>!id?'':id.startsWith('data:')||/^https?:\/\//.test(id)?id:`https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=84`;
const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const isClothingCategoryName=value=>{const name=String(value||'').toLowerCase();if(/accessor|bag|footwear|shoe|beauty|cosmetic|jewel|watch|home|decor|electronic/.test(name))return false;return /women|woman|mens?\b|kids|children|apparel|clothing|ethnic|western|wear|dress|shirts?|tops?|bottoms?|jeans?|denim|kurtas?|sarees?|saris?|lehenga|suits?|jackets?|sweaters?|hoodies?|activewear|nightwear|lingerie|t-shirts?/.test(name)};
const isAvailableClothingCategory=category=>{const inactive=value=>value===false||value===0||value==='0'||String(value).toLowerCase()==='false';const excluded=/accessor|bag|footwear|shoe|beauty|cosmetic|jewel|watch|home|decor|electronic/i.test(String(category.name||''));return !excluded&&(isClothingCategoryName(category.name)||(category.subs||[]).some(isClothingCategoryName))&&!inactive(category.is_active)&&!inactive(category.is_visible)&&String(category.status||'').toLowerCase()!=='inactive'};
const audiencePattern=audience=>String(audience).toLowerCase()==='women'?/women|woman|ladies|\bfemale\b/i:String(audience).toLowerCase()==='men'?/\bmen\b|mens|\bman\b|\bmale\b/i:/kids|children|boys|girls/i;
const productMatchesAudience=(product,audience,categories)=>{
 const pattern=audiencePattern(audience);
 const linked=categories.filter(category=>(product.categoryId!=null&&String(category.id)===String(product.categoryId))||category.subIds?.some(id=>String(id)===String(product.categoryId)||String(id)===String(product.subcategoryId)));
 return pattern.test([product.category,product.subcategory,product.gender,product.audience,product.title,...linked.flatMap(category=>[category.name,...(category.subs||[])])].join(' '));
};
const isClothingProduct=(product,categories=[])=>isClothingCategoryName(product.category)||isClothingCategoryName(product.subcategory)||isClothingCategoryName(product.title)||categories.some(category=>(product.categoryId!=null&&category.id!=null&&String(product.categoryId)===String(category.id))||category.subIds?.some(id=>String(id)===String(product.categoryId)||String(id)===String(product.subcategoryId)));
const basePath=import.meta.env.BASE_URL.replace(/\/$/,'');
const CATALOG_PAGE_SIZE=24;
const homeHeroImage=`${import.meta.env.BASE_URL}home-hero-couple.png`;
const homeMakerImage=`${import.meta.env.BASE_URL}auth-fashion-backdrop.png`;
function currentRoute(){let route=location.pathname.startsWith(basePath)?location.pathname.slice(basePath.length):location.pathname;const saved=sessionStorage.getItem('vashistreet-page-path');if(saved){sessionStorage.removeItem('vashistreet-page-path');history.replaceState({},'',basePath+saved);route=saved.split('?')[0]}return route||'/'}

export default function App(){
 const dispatch=useDispatch(); const user=useSelector(s=>s.auth.user); const token=useSelector(s=>s.auth.token); const remember=useSelector(s=>s.auth.remember); const [path,setPath]=useState(currentRoute); const [navTick,setNavTick]=useState(0); const [mobile,setMobile]=useState(false); const [quickViewId,setQuickViewId]=useState(null); const notices=useSelector(s=>s.notifications.items);
 useEffect(()=>{const visible=notices[0];if(!visible)return;const timer=window.setTimeout(()=>dispatch(dismissNotice(visible.id)),3000);return()=>window.clearTimeout(timer)},[dispatch,notices[0]?.id]);
 useEffect(()=>{setApiToken(token);try{if(remember&&token){localStorage.setItem('vashistreet-remembered-token',token);sessionStorage.removeItem('vashistreet-session-token')}else if(token){sessionStorage.setItem('vashistreet-session-token',token);localStorage.removeItem('vashistreet-remembered-token')}else{sessionStorage.removeItem('vashistreet-session-token');localStorage.removeItem('vashistreet-remembered-token')}}catch{}},[token,remember]);
 useEffect(()=>{if(!token||user)return;let active=true;(async()=>{try{const me=mapAccount(unwrapResource(await endpoints.auth.me()));if(active)dispatch(login({account:me,token,remember}));}catch{if(active)dispatch(logout());}})();return()=>{active=false}},[token,user,remember,dispatch]);
 useEffect(()=>{const unauthorised=()=>clearPrivateData();window.addEventListener('marketplace:unauthorized',unauthorised);return()=>window.removeEventListener('marketplace:unauthorized',unauthorised)},[dispatch]);
 useEffect(()=>{if(!hasApiConfig())return;let active=true;(async()=>{try{const [catalog,taxonomy]=await Promise.all([endpoints.products.list(`?per_page=${CATALOG_PAGE_SIZE}&page=1`),endpoints.categories.list()]);if(!active)return;dispatch({type:'products/replaceProducts',payload:unwrapList(catalog).map(mapProduct)});dispatch({type:'categories/replaceCategories',payload:unwrapList(taxonomy).map(mapCategory)});}catch(err){if(active)dispatch(notify({type:'error',message:`Could not load live marketplace data: ${err.message}`}));}})();return()=>{active=false}},[dispatch]);
 useEffect(()=>{if(!token||!user)return;let active=true;(async()=>{try{
   const me=mapAccount(unwrapResource(await endpoints.auth.me()));if(!active)return;
   dispatch(login({account:me,token,remember}));
   if(me.role==='customer'){
     const [cart,wish,orders,addresses]=await Promise.all([endpoints.cart.show(),endpoints.wishlist.ids(),endpoints.orders.list(),endpoints.addresses.list()]);if(!active)return;
     dispatch(replaceCart(mapCart(cart)));dispatch(replaceWishlist(unwrapList(wish).map(item=>Number(item.id||item.product_id||item))));
     dispatch(replaceOrders(unwrapList(orders).map(mapOrder)));dispatch(replaceAccounts([{...me,addresses:unwrapList(addresses).map(mapAddress)}]));
   }
 }catch(err){if(active)dispatch(notify({type:'error',message:`Could not load account data: ${err.message}`}));}})();return()=>{active=false}},[token,user?.id,remember,dispatch]);
 const go=useCallback((to)=>{history.pushState({},'',basePath+to);setPath(location.pathname.startsWith(basePath)?location.pathname.slice(basePath.length)||'/':location.pathname);setNavTick(n=>n+1);setMobile(false);window.scrollTo(0,0)},[]);
 const clearPrivateData=()=>{setApiToken(undefined);dispatch(logout());dispatch(clearCart());dispatch(clearAdmin());dispatch(replaceWishlist([]));dispatch(replaceOrders([]));dispatch(replaceAccounts([]));dispatch(replaceVendors([]));dispatch(replaceProducts([]));dispatch(replaceCategories([]));Promise.all([endpoints.products.list(`?per_page=${CATALOG_PAGE_SIZE}&page=1`),endpoints.categories.list()]).then(([products,categories])=>{dispatch(replaceProducts(unwrapList(products).map(mapProduct)));dispatch(replaceCategories(unwrapList(categories).map(mapCategory)));}).catch(()=>{});};
 const signOut=async()=>{try{await endpoints.auth.logout()}catch{}clearPrivateData();go('/')};
 useEffect(()=>{const onPop=()=>{setPath(location.pathname.startsWith(basePath)?location.pathname.slice(basePath.length)||'/':location.pathname);setNavTick(n=>n+1)};window.addEventListener('popstate',onPop);return()=>window.removeEventListener('popstate',onPop)},[]);
 useEffect(()=>{const openQuickView=event=>setQuickViewId(event.detail);window.addEventListener('marketplace:quick-view',openQuickView);return()=>window.removeEventListener('marketplace:quick-view',openQuickView)},[]);
 const parts=path.split('/').filter(Boolean).map(part=>{try{return decodeURIComponent(part)}catch{return part}});
 const [route='home',section,detail,mode]=parts;
 const studio=route==='vendor'||route==='admin';
 const authModes={register:'register',login:'login','forgot-password':'forgot','reset-password':'reset'};
 const authView=Object.hasOwn(authModes,route)||(studio&&(Object.hasOwn(authModes,section)||user?.role!==route))||(route==='profile'&&!user);
 const hideStoreChrome=authView||studio;
 let mainRoute;
 if(route==='vendor'&&section==='status')mainRoute=<VendorStatus go={go} dispatch={dispatch}/>;
 else if(route==='registration-success'||(route==='vendor'&&section==='registration-success'))mainRoute=<RegistrationResult go={go} vendor={route==='vendor'}/>;
 else if(route==='email-verified')mainRoute=<EmailVerifiedPage go={go} id={section} hash={detail}/>;
 else if(['shipping-policy','privacy-policy','returns-and-refunds','terms-and-conditions'].includes(route))mainRoute=<PolicyPage path={'/'+route}/>;
 else if(studio&&Object.hasOwn(authModes,section))mainRoute=<AuthPage go={go} dispatch={dispatch} role={route} initialMode={authModes[section]}/>;
 else if(studio&&user?.role!==route)mainRoute=<AuthPage go={go} dispatch={dispatch} role={route}/>;
 else if(route==='vendor')mainRoute=<VendorPortal go={go} user={user} signOut={signOut}/>;
 else if(route==='admin')mainRoute=<AdminPortal go={go} user={user} signOut={signOut}/>;
 else if(Object.hasOwn(authModes,route))mainRoute=<AuthPage go={go} dispatch={dispatch} initialMode={authModes[route]}/>;
 else if(route==='product')mainRoute=<ProductPage id={section} go={go} dispatch={dispatch}/>;
 else if(route==='cart')mainRoute=<CartPage go={go} dispatch={dispatch} img={img}/>;
 else if(route==='checkout')mainRoute=<CheckoutPage go={go} dispatch={dispatch}/>;
 else if(route==='order-confirmation')mainRoute=<OrderConfirmation id={section} go={go}/>;
 else if(route==='profile')mainRoute=<ProfilePage go={go} dispatch={dispatch} orderId={detail} mode={mode}/>;
 else if(route==='category')mainRoute=<ShopPage go={go} category={section||'all'} subcategory={detail}/>;
 else if(route==='help')mainRoute=<HelpPage topic={section} go={go}/>;
 else if(route==='home')mainRoute=<HomePage go={go}/>;
 else mainRoute=<main className="empty-state"><h1>Page unavailable</h1><button className="dark-button" onClick={()=>go('/')}>Back to the homepage</button></main>;
 return <div className={`${studio&&!authView?'app-shell app-shell-portal':route==='home'?'app-shell app-shell-home':'app-shell'}${authView?' app-shell-auth':''}`}>{!hideStoreChrome&&<><PromoBar/><SiteHeader go={go} mobile={mobile} setMobile={setMobile}/></>}<Suspense fallback={<main className="page-loading" role="status">Loading page…</main>}><Fragment key={navTick}>{mainRoute}</Fragment></Suspense>{!hideStoreChrome&&<SiteFooter go={go} home={route==='home'}/>}<div className="toast-stack">{notices.slice(0,1).map(n=><button key={n.id} className={`toast ${n.type}`} onClick={()=>dispatch(dismissNotice(n.id))}>{n.type==='error'?'!':'✓'} &nbsp; {n.message} <span>×</span></button>)}</div>{quickViewId!=null&&<ProductQuickView id={quickViewId} go={go} onClose={()=>setQuickViewId(null)}/>}</div>
}

function PromoBar(){const promo=useSelector(s=>s.admin.promotion);return <div className="promo-bar">{promo||'A considered wardrobe starts here'} <span>Complimentary delivery over ₹2,500</span></div>}
function SiteHeader({go,mobile,setMobile}) {
 const cart=useSelector(s=>s.cart.items);
 const wish=useSelector(s=>s.wishlist.ids);
 const user=useSelector(s=>s.auth.user);
 const categories=useSelector(s=>s.categories.items).filter(isAvailableClothingCategory);
 const products=useSelector(s=>s.products.items);
 const [search,setSearch]=useState('');
 const [searchOpen,setSearchOpen]=useState(false);
 const suggestions=search.trim()?products.filter(p=>p.status==='approved'&&isClothingProduct(p,categories)&&p.title.toLowerCase().includes(search.trim().toLowerCase())).slice(0,5):[];
 const audiencePath=audience=>'/category/all?audience='+encodeURIComponent(audience.toLowerCase());
 function visit(to){setSearchOpen(false);go(to)}
 return <header className="shop-header"><div className="header-wrap">
   <button className="mobile-trigger" aria-label="Toggle navigation" aria-expanded={mobile} onClick={()=>setMobile(!mobile)}>☰</button>
   <Brand className="brand-mark" onClick={()=>visit('/')} />
   <nav className={mobile?'nav-links open':'nav-links'} aria-label="Store departments">
     {['Women','Men','Kids'].map(audience=><button key={audience} onClick={()=>visit(audiencePath(audience))}>{audience}</button>)}
     <button onClick={()=>visit('/category/all?collection=new-arrivals')}>New Arrivals</button><button onClick={()=>visit('/category/all?collection=sale')}>Sale</button>
   </nav>
   <div className="header-tools">
     <form className="search-box" role="search" onFocus={()=>setSearchOpen(true)} onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setSearchOpen(false)}} onKeyDown={event=>{if(event.key==='Escape')setSearchOpen(false)}} onSubmit={event=>{event.preventDefault();visit('/category/all?q='+encodeURIComponent(search.trim()))}}>
       <span aria-hidden="true">⌕</span><input aria-label="Search products" value={search} onChange={event=>{setSearch(event.target.value);setSearchOpen(true)}} placeholder="Search the edit"/><button aria-label="Search">↗</button>
       {searchOpen&&suggestions.length>0&&<div className="search-suggestions">{suggestions.map(p=><button type="button" key={p.id} onClick={()=>{setSearch(p.title);visit('/product/'+(p.slug||p.id))}}>{p.title}</button>)}</div>}
     </form>
     <button className="header-link" aria-label="Customer account" onClick={()=>visit(user?.role==='customer'?'/profile':'/login')}>♙ <span>{user?.role==='customer'?user.name?.split(' ')[0]:'Account'}</span></button>
     <button className="header-link" aria-label="Wishlist" onClick={()=>visit('/category/wishlist')}>♡<span>Saved</span><i>{wish.length}</i></button>
     <button className="header-link" aria-label="Shopping bag" onClick={()=>visit('/cart')}>▱<span>Bag</span><i>{cart.reduce((a,x)=>a+x.qty,0)}</i></button>
     <button className="role-menu" onClick={()=>visit(user?.role==='admin'?'/admin':'/vendor')}>Studio ↗</button>
   </div>
 </div></header>;
}

function SiteFooter({go,home=false}){const categories=useSelector(s=>s.categories.items).filter(isAvailableClothingCategory);const dispatch=useDispatch();return <footer className="shop-footer"><div className="footer-top"><div className="footer-pitch"><Brand className="brand-mark light" onClick={()=>go('/')} /><p>Clothing, style, and thoughtful finds<br/>for every day.</p>{!home&&<><form onSubmit={e=>{e.preventDefault();dispatch(notify({type:'error',message:'Newsletter sign-up is unavailable because no subscription API is configured.'}))}}><input type="email" required placeholder="Your email address"/><button>Join our edit ↗</button></form><small>New arrivals, thoughtful notes, a little inspiration.</small></>}</div><div><b>SHOP CLOTHING</b>{categories.map(({name:x})=><button key={x} onClick={()=>go('/category/'+slug(x))}>{x}</button>)}</div><div><b>HERE TO HELP</b><button onClick={()=>go('/profile')}>Your account</button><button onClick={()=>go('/profile')}>Orders & returns</button><button onClick={()=>go('/help/delivery')}>Delivery information</button><button onClick={()=>go('/help/faq')}>Frequently asked</button><button onClick={()=>go('/shipping-policy')}>Shipping Policy</button><button onClick={()=>go('/privacy-policy')}>Privacy Policy</button><button onClick={()=>go('/returns-and-refunds')}>Returns & Refunds</button><button onClick={()=>go('/terms-and-conditions')}>Terms & Conditions</button></div><div><b>SELL WITH US</b><button onClick={()=>go('/vendor')}>Vendor studio</button><button onClick={()=>go('/vendor/register')}>Become a seller</button><button onClick={()=>go('/admin')}>Marketplace team</button></div></div><div className="footer-bottom"><span>© 2026 Vashistreet Marketplace</span><span>Independent clothing labels. Made for real life.</span><span>UPI · Visa · Mastercard · COD</span></div></footer>}

function HomePage({go}) {
 const dispatch=useDispatch();
 const allCategories=useSelector(s=>s.categories.items);
 const allProducts=useSelector(s=>s.products.items);
 const categories=allCategories.filter(isAvailableClothingCategory);
 const products=allProducts.filter(product=>product.status==='approved'&&isClothingProduct(product,categories));
 const [latest,setLatest]=useState([]),[retrying,setRetrying]=useState(false),[catalogError,setCatalogError]=useState('');
 useEffect(()=>{let active=true;endpoints.products.latest('?per_page=8').then(response=>{if(active)setLatest(unwrapList(response).map(mapProduct))}).catch(()=>{});return()=>{active=false}},[]);
 const browseCategories=categories.flatMap(category=>(category.subs||[]).map((name,index)=>({name,id:category.subIds?.[index],parent:category}))).map(item=>({...item,image:item.parent.image||products.find(product=>item.id!=null&&String(product.categoryId)===String(item.id)&&product.image)?.image||homeHeroImage})).slice(0,4);
 const reportedLatest=latest.filter(product=>isClothingProduct(product,categories));
 const clothingLatest=reportedLatest.length?reportedLatest:products.slice(0,4);
 const storyProducts=(clothingLatest.length?clothingLatest:products).filter(product=>product.image).slice(0,6);
 const communityProducts=products.filter(product=>product.image).slice(0,6);
 async function retryCatalog(){setRetrying(true);setCatalogError('');try{await endpoints.health();const [catalog,taxonomy,arrivals]=await Promise.all([endpoints.products.list(`?per_page=${CATALOG_PAGE_SIZE}&page=1`),endpoints.categories.list(),endpoints.products.latest('?per_page=8')]);dispatch(replaceProducts(unwrapList(catalog).map(mapProduct)));dispatch(replaceCategories(unwrapList(taxonomy).map(mapCategory)));setLatest(unwrapList(arrivals).map(mapProduct));}catch(error){setCatalogError(error.message)}finally{setRetrying(false)}}
 return <main className="home-page">
   <section className="home-hero"><div className="home-hero-copy"><span className="kicker">NEW SEASON EDIT</span><h1>Wear what<br/>feels like <i>you.</i></h1><p>Timeless styles, everyday essentials and new-season picks from independent clothing labels.</p><div className="home-hero-actions"><button className="dark-button" onClick={()=>go('/category/all')}>Shop now <span>↗</span></button><button className="outline-button" onClick={()=>go('/category/all')}>Explore the collection</button></div><div className="home-hero-picks">{browseCategories.slice(0,3).map(item=><button key={item.id||item.name} onClick={()=>go('/category/'+slug(item.parent.name)+'/'+slug(item.name))}><img src={img(item.image,120)} alt="" decoding="async"/><span>{item.name}</span><b>↗</b></button>)}</div></div><div className="home-hero-art" role="img" aria-label="Fashion couple walking through a European city street"><img src={homeHeroImage} alt="" fetchPriority="high" decoding="async"/><span>SHOP THE LOOK · NEW SEASON</span></div></section>
   <section className="home-benefits" aria-label="Marketplace benefits"><div><span>♧</span><b>Independent labels</b><small>Discover makers on Vashistreet</small></div><div><span>↻</span><b>Easy returns</b><small>Eligible orders can request a return</small></div><div><span>◇</span><b>Live availability</b><small>Stock checked at checkout</small></div><div><span>✧</span><b>Latest arrivals</b><small>Fresh picks from the marketplace</small></div></section>
   {!categories.length&&!products.length&&!allCategories.length&&!allProducts.length&&<section className="home-catalog-empty"><div><span className="kicker">MARKETPLACE CATALOG</span><h2>We couldn’t load the live collection.</h2><p>Product and category data come from the marketplace API. Check your connection and try again.</p><button className="dark-button" disabled={retrying} onClick={retryCatalog}>{retrying?'Checking marketplace…':'Retry connection ↻'}</button>{catalogError&&<small role="alert">{catalogError}</small>}</div></section>}
   {!categories.length&&!products.length&&(allCategories.length>0||allProducts.length>0)&&<section className="home-catalog-empty"><div><span className="kicker">CLOTHING COLLECTION</span><h2>No clothing is listed just yet.</h2><p>Check back soon for apparel from Vashistreet’s independent labels.</p></div></section>}
   {clothingLatest.length>0&&<ProductRail title="Just landed — new arrivals" kicker="FRESH FROM THE LABELS" products={clothingLatest.slice(0,4)} go={go}/>}
   {(storyProducts.length>0)&&<section className="home-look"><div className="home-section-heading"><div><span className="kicker">SHOP THE LOOK</span><h2>AUTUMN <i>TRANSITION</i></h2></div><button className="plain-link" onClick={()=>go('/category/all')}>Shop clothing&nbsp; →</button></div><div className="home-look-layout"><button className="home-look-image" onClick={()=>go('/category/all')} aria-label="Explore the clothing edit"><img src={homeHeroImage} alt="Couple wearing new season clothing" loading="lazy" decoding="async"/><span>Explore the edit&nbsp; ↗</span></button><div className="home-look-products">{storyProducts.slice(0,3).map(product=><button key={product.id} onClick={()=>go('/product/'+(product.slug||product.id))}><img src={img(product.image,260)} alt="" loading="lazy" decoding="async"/><span><b>{product.title}</b><small>{money(product.price)}</small></span></button>)}</div></div></section>}
   {categories.length>0&&<section className="home-discover"><div className="home-discover-heading"><span className="kicker">A LITTLE INSPIRATION</span><h2>Find your next <i>favourite</i></h2><button className="plain-link" onClick={()=>go('/category/all')}>Shop the edit&nbsp; →</button></div><div className="home-seller-cta"><span className="kicker">FOR INDEPENDENT MAKERS</span><h2>Your label has a place <i>here.</i></h2><p>Meet customers looking for thoughtful pieces from independent brands.</p><button className="dark-button" onClick={()=>go('/vendor/register')}>Become a seller&nbsp; ↗</button></div></section>}
   {browseCategories.length>0&&<section className="home-section home-categories"><div className="home-section-heading"><h2>Shop by <i>category</i></h2><button className="plain-link" onClick={()=>go('/category/all')}>Explore all&nbsp; →</button></div><div className="home-category-grid">{browseCategories.map(item=><button key={item.id||item.name} className="home-category-card" aria-label={`Shop ${item.name}`} onClick={()=>go('/category/'+slug(item.parent.name)+'/'+slug(item.name))}><img src={img(item.image,500)} alt="" loading="lazy" decoding="async"/><span>{item.name}</span></button>)}</div></section>}
   {products.length>0&&<ProductRail title="Everyday favourites" kicker="THOUGHTFULLY CHOSEN" products={products.slice(0,4)} go={go}/>}
   {storyProducts.length>0&&<section className="home-editorial"><div className="home-section-heading"><div><span className="kicker">NOTES FROM THE VASHISTREET EDIT</span><h2>Stories with <i>staying power</i></h2></div><button className="plain-link" onClick={()=>go('/category/all')}>Explore the edit&nbsp; →</button></div><div className="home-editorial-grid"><button onClick={()=>go('/category/all')}><img src={homeHeroImage} alt="New season style on a city street" loading="lazy" decoding="async"/><span>THE ART OF LAYERING</span><b>Pieces for the in-between days</b><small>Easy layers, considered colour and clothes made for everyday plans.</small></button><button onClick={()=>go('/vendor/register')}><img src={homeMakerImage} alt="Clothing and accessories displayed in an independent boutique" loading="lazy" decoding="async"/><span>MEET THE MAKERS</span><b>Thoughtful work, made by hand</b><small>Get to know the independent labels behind the pieces you love.</small></button></div></section>}
   {communityProducts.length>0&&<section className="home-community"><div className="home-section-heading"><div><span className="kicker">COMMUNITY STYLE NOTES</span><h2>Worn out in the <i>world</i></h2></div><span className="community-tag">#VASHISTREET</span></div><div className="home-community-grid">{communityProducts.map(product=><button key={product.id} onClick={()=>go('/product/'+(product.slug||product.id))}><img src={img(product.image,380)} alt={product.title} loading="lazy" decoding="async"/><span>{product.title}</span></button>)}</div></section>}
   <section className="home-values"><div><span>◉</span><b>Thoughtfully sourced</b><small>Timeless materials made to last.</small></div><div><span>♧</span><b>Supporting independent makers</b><small>Considered pieces from local labels.</small></div><div><span>✳</span><b>Conscious purchasing</b><small>Buy what you’ll wear and keep.</small></div></section>
   <section className="home-newsletter"><div><span className="kicker">THE VASHISTREET EDIT</span><h2>Stay in the loop.</h2><p>New arrivals, thoughtful notes and a little inspiration, delivered occasionally.</p></div><form onSubmit={event=>{event.preventDefault();dispatch(notify({type:'error',message:'Newsletter sign-up is unavailable because no subscription API is configured.'}))}}><input type="email" required placeholder="Your email address" aria-label="Your email address"/><button>Subscribe ↗</button></form></section>
 </main>;
}

function ProductRail({title,kicker,products,go}){return <section className="product-rail"><div className="section-title"><div><span className="kicker">{kicker}</span><h2>{title}</h2></div><button className="plain-link" onClick={()=>go('/category/all')}>See everything ↗</button></div><div className="product-grid">{products.map(p=><ProductCard key={p.id} p={p} go={go}/>)}</div></section>}
const ProductCard=memo(function ProductCard({p,go}){const dispatch=useDispatch();const saved=useSelector(s=>s.wishlist.ids.includes(p.id));const customer=useSelector(s=>s.auth.user?.role==='customer');const preview=()=>window.dispatchEvent(new CustomEvent('marketplace:quick-view',{detail:p.slug||p.id}));async function toggle(event){event.stopPropagation();if(!customer){go('/login');return}try{if(saved)await endpoints.wishlist.remove(p.id);else await endpoints.wishlist.add({product_id:p.id});dispatch(toggleWishlist(p.id));}catch(err){dispatch(notify({type:'error',message:err.message}))}}async function moveSaved(event){event.stopPropagation();if(!customer){go('/login');return}try{dispatch(replaceCart(mapCart(await endpoints.wishlist.moveToCart(p.id))));dispatch(toggleWishlist(p.id));dispatch(notify('Moved to your bag'));}catch(err){dispatch(notify({type:'error',message:err.message}))}}return <article className="product-card"><div className="product-card-image" onClick={preview}><img src={img(p.image)} alt={p.title} loading="lazy" decoding="async"/><span className="product-tag">{p.tag||p.category}</span><button className={`heart-button ${saved?'saved':''}`} onClick={toggle} aria-label="Save product">{saved?'♥':'♡'}</button><button className="quick-add" onClick={saved?moveSaved:e=>{e.stopPropagation();preview()}}>{saved?'Move to bag ↗':'Choose options ↗'}</button></div><div className="product-card-meta"><div><button onClick={preview}>{p.title}</button><small>{p.category} · {p.vendor}</small></div><b>{money(p.price)}</b></div><div className="rating-line"><span>★★★★★</span> {p.rating} <small>({p.reviews})</small></div></article>});

function ProductQuickView({id,go,onClose}) {
 const dispatch=useDispatch();
 const catalogProduct=useSelector(state=>state.products.items.find(item=>String(item.id)===String(id)||item.slug===id));
 const user=useSelector(state=>state.auth.user);
 const cart=useSelector(state=>state.cart.items);
 const savedIds=useSelector(state=>state.wishlist.ids);
 const [detail,setDetail]=useState(null),[loadError,setLoadError]=useState(''),[size,setSize]=useState(''),[color,setColor]=useState(''),[quantity,setQuantity]=useState(1);
 useEffect(()=>{let active=true;setDetail(null);setLoadError('');setSize('');setColor('');setQuantity(1);endpoints.products.show(id).then(response=>{if(active)setDetail(mapProduct(unwrapResource(response)))}).catch(error=>{if(active)setLoadError(error.message)});return()=>{active=false}},[id]);
 useEffect(()=>{const previous=document.body.style.overflow;document.body.style.overflow='hidden';const closeOnEscape=event=>{if(event.key==='Escape')onClose()};window.addEventListener('keydown',closeOnEscape);return()=>{document.body.style.overflow=previous;window.removeEventListener('keydown',closeOnEscape)}},[onClose]);
 const product=detail||catalogProduct;
 if(!product)return <div className="product-quick-backdrop" onClick={onClose}><section className="product-quick-modal" role="dialog" aria-modal="true" aria-label="Product details" onClick={event=>event.stopPropagation()}><button className="product-quick-close" onClick={onClose} aria-label="Close product details">×</button><div className="product-quick-info"><h2>{loadError?'Could not load this product':'Loading product…'}</h2>{loadError&&<p>{loadError}</p>}</div></section></div>;
 const sizes=product.sizes||[],colors=product.colors||[],variants=product.variants||[];
 const selectedSize=size||product.variant_size||sizes[0]||'',selectedColor=color||product.variant_color||colors[0]||'';
 const selected=variants.find(option=>(!selectedSize||option.variant_size===selectedSize)&&(!selectedColor||option.variant_color===selectedColor));
 const active=selected?mapProduct(selected):product;
 const variant=[selectedSize,selectedColor].filter(Boolean).join(' / ');
 const ordered=cart.filter(line=>line.productId===active.id).reduce((total,line)=>total+line.qty,0);
 const available=Math.max(0,Number(active.stock||0)-ordered);
 const saved=savedIds.includes(active.id);
 const photos=[...new Set([product.image,...(product.images||[]).map(image=>typeof image==='string'?image:image?.url)].filter(Boolean))];
 function save(){if(!user||user.role!=='customer'){onClose();go('/login');return}const request=saved?endpoints.wishlist.remove(active.id):endpoints.wishlist.add({product_id:active.id});request.then(()=>dispatch(toggleWishlist(active.id))).catch(error=>dispatch(notify({type:'error',message:error.message}))) }
 return <div className="product-quick-backdrop" onClick={onClose}><section className="product-quick-modal" role="dialog" aria-modal="true" aria-label={`${product.title} quick view`} onClick={event=>event.stopPropagation()}><button className="product-quick-close" onClick={onClose} aria-label="Close product details">×</button><div className="product-quick-gallery"><img className="product-quick-main-image" src={img(photos[0]||product.image,1100)} alt={product.title} decoding="async"/>{photos.length>1&&<div className="product-quick-thumbnails">{photos.slice(0,5).map((photo,index)=><img key={photo+index} src={img(photo,130)} alt={`${product.title} view ${index+1}`} loading="lazy" decoding="async"/>)}</div>}</div><div className="product-quick-info"><span className="kicker">{product.vendor||'VASHISTREET'} · {product.category}</span><h2>{product.title}</h2><div className="product-quick-rating"><span>★★★★★</span> {product.rating||0} <small>({product.reviews||0} reviews)</small></div><div className="product-quick-price">{money(active.price)} {active.oldPrice&&<><del>{money(active.oldPrice)}</del><small>{Math.round((1-active.price/active.oldPrice)*100)}% off</small></>}</div><p>{product.description||'Thoughtfully chosen for real life: easy to wear, lovely to keep, and made to fit right into your everyday.'}</p>{colors.length>0&&<div className="product-quick-options"><b>Colour{selectedColor?' · '+selectedColor:''}</b><div>{colors.map(option=><button key={option} aria-label={option} aria-pressed={selectedColor===option} className={`product-color-swatch${selectedColor===option?' selected':''}`} onClick={()=>setColor(option)}>{option}</button>)}</div></div>}{sizes.length>0&&<div className="product-quick-options"><b>Choose size</b><div>{sizes.map(option=><button key={option} aria-pressed={selectedSize===option} className={`product-size-option${selectedSize===option?' selected':''}`} onClick={()=>setSize(option)}>{option}</button>)}</div></div>}<div className="product-quick-quantity"><b>Quantity</b><span>{available} available</span><div><button aria-label="Decrease quantity" disabled={quantity<=1} onClick={()=>setQuantity(value=>Math.max(1,value-1))}>−</button><span>{quantity}</span><button aria-label="Increase quantity" disabled={quantity>=available} onClick={()=>setQuantity(value=>Math.min(available,value+1))}>+</button></div></div><div className="product-quick-actions"><button className="dark-button" disabled={!available||quantity>available} onClick={()=>{addPiece(dispatch,active,variant,quantity,available,user?.role==='customer',go);onClose()}}>Add to bag · {money(active.price*quantity)}</button><button className={`product-quick-save${saved?' saved':''}`} onClick={save} aria-label={saved?'Remove from wishlist':'Save to wishlist'}>{saved?'♥':'♡'}</button></div><button className="product-quick-full-link" onClick={()=>{onClose();go('/product/'+(product.slug||product.id))}}>View full product details&nbsp; ↗</button></div></section></div>;
}

function ShopPage({go,category,subcategory}) {
 const dispatch=useDispatch();
 const allProducts=useSelector(s=>s.products.items);
 const allCategories=useSelector(s=>s.categories.items);
 const categories=useMemo(()=>allCategories.filter(isAvailableClothingCategory),[allCategories]);
 const products=useMemo(()=>allProducts.filter(product=>isClothingProduct(product,categories)),[allProducts,categories]);
 const wish=useSelector(s=>s.wishlist.ids);
 const params=new URLSearchParams(location.search);
 const collection=params.get('collection')||'';
 const department=categories.find(c=>slug(c.name)===category);
 const query=params.get('q')||'';
 const audience=params.get('audience')||'';
 const [collectionProducts,setCollectionProducts]=useState(null);
 const [collectionError,setCollectionError]=useState('');
 useEffect(()=>{if(collection!=='new-arrivals')return;let active=true;endpoints.products.latest(`?per_page=${CATALOG_PAGE_SIZE}&page=1`).then(response=>{if(active)setCollectionProducts(unwrapList(response).map(mapProduct))}).catch(error=>{if(active)setCollectionError(error.message)});return()=>{active=false}},[collection]);
 const [filtersOpen,setFiltersOpen]=useState(false);
 const [filters,setFilters]=useState({size:'',brand:'',color:params.get('color')||'',min:'',max:'',sort:'featured'});
 const [page,setPage]=useState(1);
 const [catalogPage,setCatalogPage]=useState(()=>Math.max(1,Math.ceil(allProducts.length/CATALOG_PAGE_SIZE)));
 const [canLoadMore,setCanLoadMore]=useState(true),[loadingMore,setLoadingMore]=useState(false),[catalogError,setCatalogError]=useState('');
 const update=(key,value)=>{setFilters(old=>({...old,[key]:value}));setPage(1)};
 async function loadMore(){
   if(loadingMore||!canLoadMore)return;
   setLoadingMore(true);setCatalogError('');
   const nextPage=catalogPage+1;
   try{
     const response=collection==='new-arrivals'
       ?await endpoints.products.latest(`?per_page=${CATALOG_PAGE_SIZE}&page=${nextPage}`)
       :await endpoints.products.list(`?per_page=${CATALOG_PAGE_SIZE}&page=${nextPage}`);
     const incoming=unwrapList(response).map(mapProduct);
     const existing=collection==='new-arrivals'?(collectionProducts||[]):allProducts;
     const known=new Set(existing.map(product=>String(product.id)));
     const additions=incoming.filter(product=>!known.has(String(product.id)));
     if(!additions.length){setCanLoadMore(false);return}
     if(collection==='new-arrivals')setCollectionProducts(current=>[...(current||[]),...additions]);
     else dispatch(replaceProducts([...allProducts,...additions]));
     setCatalogPage(nextPage);
     if(incoming.length<CATALOG_PAGE_SIZE)setCanLoadMore(false);
   }catch(error){setCatalogError(error.message)}
   finally{setLoadingMore(false)}
 }
 const base='/category/'+category;
 const source=useMemo(()=>collection==='new-arrivals'&&collectionProducts?.length?collectionProducts:products,[collection,collectionProducts,products]);
 const pool=useMemo(()=>source.filter(p=>p.status==='approved'&&isClothingProduct(p,categories)&&(category==='all'||category==='wishlist'&&wish.includes(p.id)||slug(p.category)===category||department&&[department.id,...(department.subIds||[])].some(id=>String(id)===String(p.categoryId)||String(id)===String(p.subcategoryId)))),[source,categories,category,wish,department]);
 const matches=useMemo(()=>pool.filter(p=>
   (!audience||productMatchesAudience(p,audience,categories))&&
   (!subcategory||slug(p.subcategory)===subcategory)&&
   (collection!=='sale'||(p.oldPrice&&p.oldPrice>p.price))&&
   (!query||[p.title,p.category,p.vendor,p.subcategory,p.gender,p.audience].join(' ').toLowerCase().includes(query.toLowerCase()))&&
   (!filters.min||p.price>=Number(filters.min))&&(!filters.max||p.price<=Number(filters.max))&&
   (!filters.brand||p.vendor===filters.brand)&&(!filters.size||p.sizes?.includes(filters.size))&&
   (!filters.color||p.colors?.some(color=>color.toLowerCase()===filters.color.toLowerCase()))
 ).sort((a,b)=>filters.sort==='price-low'?a.price-b.price:filters.sort==='price-high'?b.price-a.price:filters.sort==='rating'?b.rating-a.rating:filters.sort==='newest'?Date.parse(b.created_at||'')-Date.parse(a.created_at||''):0),[pool,audience,subcategory,query,collection,filters]);
 const pages=Math.max(1,Math.ceil(matches.length/CATALOG_PAGE_SIZE));
 const activePage=Math.min(page,pages);
 const items=matches.slice((activePage-1)*CATALOG_PAGE_SIZE,activePage*CATALOG_PAGE_SIZE);
 const subs=(department?.subs||[...new Set(categories.flatMap(c=>c.subs))]).filter(isClothingCategoryName);
 const name=audience?audience.charAt(0).toUpperCase()+audience.slice(1)+' clothing':category==='wishlist'?'Your saved pieces':subs.find(value=>slug(value)===subcategory)||department?.name||'All pieces';
 const attributes=useMemo(()=>[['Brand','brand',pool.map(p=>p.vendor)],['Size','size',pool.flatMap(p=>p.sizes||[])],['Colour','color',pool.flatMap(p=>p.colors||[]).map(value=>value.toLowerCase())]],[pool]);
 return <main className="catalog-page"><div className="catalog-banner"><span className="kicker">VASHISTREET CLOTHING</span><h1>{collection==='new-arrivals'?'New arrivals':collection==='sale'?'Sale edit':name}<i>.</i></h1>{query&&<p>Search results for “{query}”</p>}<div className="breadcrumbs"><button className="plain-link" onClick={()=>go('/')}>Home</button> / <button className="plain-link" onClick={()=>go('/category/all')}>Shop clothing</button> / {collection==='new-arrivals'?'New arrivals':collection==='sale'?'Sale':name}</div></div>
 <div className="catalog-layout"><aside className={filtersOpen?'filter-sidebar open':'filter-sidebar'}>
 <div className="filter-title"><b>Refine the edit</b><button onClick={()=>go(base)}>Clear all</button></div>
 <label>Category<select value={department?.name||'All'} onChange={event=>go('/category/'+slug(event.target.value))}><option>All</option>{categories.map(c=><option key={c.name}>{c.name}</option>)}</select></label>
 <label>Subcategory<select value={subcategory||''} onChange={event=>go(base+(event.target.value?'/'+event.target.value:'')+location.search)}><option value="">All</option>{subs.map(value=><option key={value} value={slug(value)}>{value}</option>)}</select></label>
 <label>Price range</label><div className="price-inputs"><input type="number" min="0" aria-label="Minimum price" value={filters.min} onChange={event=>update('min',event.target.value)}/><span>to</span><input type="number" min="0" aria-label="Maximum price" value={filters.max} onChange={event=>update('max',event.target.value)}/></div>
 {attributes.map(([label,key,values])=><label key={key}>{label}<select value={key==='color'?filters[key].toLowerCase():filters[key]} onChange={event=>update(key,event.target.value)}><option value="">All</option>{[...new Set(values)].sort().map(value=><option key={value}>{value}</option>)}</select></label>)}
 </aside><section className="catalog-results"><div className="catalog-tools"><span>{matches.length} pieces in this edit</span><div><button className="mobile-filter" aria-expanded={filtersOpen} onClick={()=>setFiltersOpen(!filtersOpen)}>☷ Refine</button><label>Sort by <select value={filters.sort} onChange={event=>update('sort',event.target.value)}><option value="featured">Featured</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="rating">Top rated</option></select></label></div></div>
 {items.length?<><div className="product-grid">{items.map(p=><ProductCard key={p.id} p={p} go={go}/>)}</div><div className="pagination"><button disabled={activePage<=1} onClick={()=>setPage(activePage-1)}>← Previous</button><span>Page {activePage} of {pages} · {matches.length} loaded</span><button disabled={activePage>=pages} onClick={()=>setPage(activePage+1)}>Next →</button></div>{canLoadMore&&<div className="catalog-load-more"><button className="dark-button" disabled={loadingMore} onClick={loadMore}>{loadingMore?'Loading more pieces…':'Load more pieces'}</button>{catalogError&&<p className="form-error" role="alert">{catalogError}</p>}</div>}</>:<div className="empty-state"><h2>{collection==='new-arrivals'&&!collectionProducts&&!collectionError?'Loading new arrivals…':collectionError?`Could not load new arrivals: ${collectionError}`:collection==='sale'?'No clothing is currently on sale.':category==='wishlist'?'No saved pieces in this view.':'No pieces match this view.'}</h2><button className="dark-button" onClick={()=>go('/category/all')}>See all clothing ↗</button></div>}</section></div></main>;
}

function ProductPage({id,go,dispatch}){const p=useSelector(s=>s.products.items.find(x=>(String(x.id)===String(id)||x.slug===id)&&x.status==='approved'));
 const customer=useSelector(s=>s.auth.user?.role==='customer');const [related,setRelated]=useState([]);const [remoteReviews,setRemoteReviews]=useState([]);
 useEffect(()=>{let active=true;(async()=>{try{const response=unwrapResource(await endpoints.products.show(id));if(!active)return;const detail=mapProduct(response);dispatch(saveProduct(detail));const [reviews,suggestions]=await Promise.all([endpoints.products.reviews(detail.slug||id),endpoints.products.related(detail.slug||id,'?limit=6')]);if(!active)return;setRemoteReviews(unwrapList(reviews));setRelated(unwrapList(suggestions).map(mapProduct));if(customer)await endpoints.history.add({product_id:detail.id});}catch{}})();return()=>{active=false}},[id,customer,dispatch]);
 const [size,setSize]=useState('');const [color,setColor]=useState('');const [qty,setQty]=useState(1);const [photo,setPhoto]=useState(0);const [pin,setPin]=useState('');const [pinMsg,setPinMsg]=useState('');const [review,setReview]=useState('');const [rating,setRating]=useState(5);if(!p)return <main className="empty-state"><h2>Loading product…</h2><button className="dark-button" onClick={()=>go('/category/all')}>Back to the edit</button></main>;const reviews=remoteReviews.length?remoteReviews:p.reviewList||[];
 const selectedSize=size||p.variant_size||p.sizes?.[0]||'';const selectedColor=color||p.variant_color||p.colors?.[0]||'';const selectedVariant=p.variants?.find(option=>(!selectedSize||option.variant_size===selectedSize)&&(!selectedColor||option.variant_color===selectedColor));const activeProduct=selectedVariant?mapProduct(selectedVariant):p;
 const ordered=useSelector(s=>s.cart.items.filter(line=>line.productId===activeProduct.id).reduce((sum,line)=>sum+line.qty,0));const saved=useSelector(s=>s.wishlist.ids.includes(activeProduct.id));
 const photos=[...new Set([p.image,...(p.images||[])].filter(Boolean))];
 const variant=[selectedSize,selectedColor].filter(Boolean).join(' / ');
 const available=Math.max(0,activeProduct.stock-ordered);
 async function toggleSaved(){if(!customer){go('/login');return}try{if(saved)await endpoints.wishlist.remove(activeProduct.id);else await endpoints.wishlist.add({product_id:activeProduct.id});dispatch(toggleWishlist(activeProduct.id));}catch(err){dispatch(notify({type:'error',message:err.message}))}}
 return <main className="product-detail-page"><div className="breadcrumbs"><button className="plain-link" onClick={()=>go('/')}>Home</button> / <button className="plain-link" onClick={()=>go('/category/'+slug(p.category))}>{p.category}</button> / {p.title}</div><div className="detail-layout"><div className="detail-gallery"><img src={img(photos[photo]||p.image,1100)} alt={p.title} fetchPriority="high" decoding="async"/>{photos.length>1&&<div className="gallery-thumbs">{photos.map((image,index)=><button key={image} aria-label={'View photo '+(index+1)} aria-pressed={photo===index} onClick={()=>setPhoto(index)}><img src={img(image,100)} alt="" loading="lazy" decoding="async"/></button>)}</div>}<div className="detail-material">MATERIAL NOTES <b>{p.material||p.description}</b></div></div><div className="detail-info"><span className="kicker">{p.category.toUpperCase()} · {p.tag?.toUpperCase()}</span><h1>{p.title}</h1><div className="detail-rating"><span>★★★★★</span> {p.rating} <small>({p.reviews} reviews)</small></div><div className="detail-price">{money(p.price)} {p.oldPrice&&<del>{money(p.oldPrice)}</del>}</div><p>{p.description||'Thoughtfully chosen for real life: easy to wear, lovely to keep, and made to fit right into your everyday.'}</p>
 {[[p.sizes,size,setSize,'Size'],[p.colors,color,setColor,'Colour']].map(([options,selected,change,label])=>options?.length>0&&<div key={label} className="variant-block"><b>{label}</b><div>{options.map(value=><button key={value} aria-pressed={(selected||options[0])===value} className={(selected||options[0])===value?'selected':''} onClick={()=>change(value)}>{value}</button>)}</div></div>)}
 <label className="product-quantity">Quantity<input type="number" min="1" max={Math.max(1,available)} value={qty} disabled={!available} onChange={event=>{const value=event.target.valueAsNumber;if(Number.isInteger(value)&&value>=1&&value<=available)setQty(value)}}/></label>
 <div className="stock-note">{available>0?`● In stock · ${available} available`:'No additional stock available'}</div>
 <div className="detail-actions"><button className="dark-button" disabled={qty>available} onClick={()=>addPiece(dispatch,activeProduct,variant,qty,available,customer,go)}>Add to bag · {money(activeProduct.price*qty)} ↗</button><button className="save-detail" aria-pressed={saved} onClick={toggleSaved}>{saved?'♥ Saved':'♡ Save for later'}</button></div><div className="delivery-check"><b>Delivery check</b><div><input value={pin} onChange={e=>setPin(e.target.value)} maxLength="6" placeholder="Enter your PIN code"/><button onClick={()=>setPinMsg(/^\d{6}$/.test(pin)?`Delivery available to ${pin} · arrives in 3–5 days`:'Enter a valid 6-digit PIN code')}>Check ↗</button></div><small>{pinMsg||'Complimentary delivery over ₹2,500 · Easy 14-day returns'}</small></div><div className="product-accordions"><details open><summary>Fit & feel</summary><p>Designed for an easy, everyday fit. If between sizes, choose the one you usually reach for.</p></details><details><summary>Materials & care</summary><p>{p.material}. Follow the care label to keep your piece lovely for longer.</p></details><details><summary>About {p.vendor}</summary><p>An independent Vashistreet label making pieces with a point of view.</p></details></div></div></div><section className="reviews-section"><div><span className="kicker">NOTES FROM THE COMMUNITY</span><h2>Worn, loved, <i>reviewed.</i></h2><p><b>{p.rating} out of 5</b> · Based on {p.reviews} reviews</p>{reviews.length?reviews.map((r,i)=><article className="review-card" key={i}><span>{'★'.repeat(r.rating)}{'☆'.repeat(5-r.rating)}</span><b>{r.customer?.name||r.name||'Customer'}</b><p>{r.comment||r.text}</p></article>):<p>Be the first to leave a note about this piece.</p>}</div><form onSubmit={async e=>{e.preventDefault();if(!review.trim())return;if(!customer){go('/login');return}try{await endpoints.reviews.create({product_id:p.id,rating,title:'',comment:review.trim()});dispatch(notify('Thank you for sharing your review'));setReview('');setRemoteReviews(unwrapList(await endpoints.products.reviews(p.slug||id)));}catch(err){dispatch(notify({type:'error',message:err.message}))}}}><h3>Leave a review</h3><label>Your rating<select value={rating} onChange={e=>setRating(Number(e.target.value))}>{[5,4,3,2,1].map(n=><option key={n} value={n}>{n} stars</option>)}</select></label><textarea value={review} onChange={e=>setReview(e.target.value)} placeholder="How did this piece work for you?" required/><button className="dark-button">Share your review ↗</button></form></section>{related.length>0&&<section className="product-rail"><div className="section-title"><h2>You may also like</h2></div><div className="product-grid">{related.map(item=><ProductCard key={item.id} p={item} go={go}/>)}</div></section>}</main>}

function ProfilePage({go,dispatch,orderId,mode}) {
 const user=useSelector(s=>s.auth.user);
 const account=useSelector(s=>s.auth.accounts.find(a=>a.id===user?.id));
 const orders=useSelector(s=>s.orders.items).filter(o=>o.customerId===user?.id);
 if(!user)return <AuthPage go={go} dispatch={dispatch} destination={orderId?'/profile/orders/'+orderId:'/profile'}/>;
 const profile=account||{...user,addresses:[]};
 const selectedOrder=orders.find(order=>String(order.id)===String(orderId));
 return <main className="profile-page customer-account-page"><header className="customer-account-hero"><span className="kicker">YOUR VASHISTREET</span><h1>My <i>Account</i></h1><p>Manage your profile, orders, addresses and more.</p></header><div className="customer-account-wrap"><AccountTools go={go} dispatch={dispatch} user={user} account={profile} orders={orders} selectedOrder={selectedOrder} orderMode={mode}/></div></main>;
}
function HelpPage({topic,go}) {
 const email=useSelector(s=>s.admin.supportEmail);
 const copy={delivery:['Delivery information','Delivery estimates and availability are shown during checkout based on your address.'],faq:['Frequently asked questions','Visit your account to track an order or request a cancellation or return. Available payment methods are shown at checkout.']};
 const [title,description]=copy[topic]||copy.faq;
 return <main className="confirmation-page"><h1>{title}</h1><p>{description}</p>{email&&<p><a href={'mailto:'+email}>{email}</a></p>}<button className="dark-button" onClick={()=>go('/profile')}>Your account</button></main>;
}
