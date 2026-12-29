import { configureStore, createSlice, nanoid } from '@reduxjs/toolkit';

const starter = {
  auth:{ user:null, accounts:[], token:null },
  products:{items:[]}, categories:{items:[]}, cart:{items:[]}, wishlist:{ids:[]},
  vendors:{items:[]}, admin:{coupons:[],banners:[],reports:[]}, orders:{items:[]},
  filters:{query:'',category:'All',subcategory:'All',color:'',min:0,max:5000,sort:'featured',page:1,pageSize:8},
  notifications:{items:[]},
};
function loadState(){
  // Restore only the opaque session token. User and marketplace records are
  // reloaded from the API after the token is validated on app start.
  let token = null, remember = false;
  try { token = sessionStorage.getItem('vashistreet-session-token'); } catch {}
  try { if (!token) { token = localStorage.getItem('vashistreet-remembered-token'); remember = Boolean(token); } } catch {}
  return { ...starter, auth: { ...starter.auth, token, remember } };
}
const publicAccount = ({id,name,email,role,vendorId}) => ({id,name,email,role,vendorId});
const authSlice=createSlice({
  name:'auth',initialState:loadState().auth,
  reducers:{
    login(state,{payload:{account,token,remember=false}}){state.user=publicAccount(account);state.token=token||null;state.remember=Boolean(remember)},
    logout(state){state.user=null;state.token=null;state.remember=false},
    replaceAccounts(state,{payload}){state.accounts=payload},
    register(state,{payload}){state.accounts.push(payload)},
    saveAccount(state,{payload}){
      const account=state.accounts.find(item=>item.id===payload.id);
      if(!account)return;
      Object.assign(account,payload);
      if(state.user?.id===account.id)state.user=publicAccount(account);
    }
  }
});
const productsSlice=createSlice({name:'products',initialState:loadState().products,reducers:{replaceProducts(s,a){s.items=a.payload},saveProduct(s,a){const p=a.payload;const i=s.items.findIndex(x=>x.id===p.id);i<0?s.items.unshift(p):s.items[i]=p},deleteProduct(s,a){s.items=s.items.filter(p=>p.id!==a.payload)},setProductStatus(s,a){const p=s.items.find(p=>p.id===a.payload.id);if(p)p.status=a.payload.status},updateInventory(s,a){const p=s.items.find(p=>p.id===a.payload.id);if(p)p.stock=Math.max(0,Number(a.payload.stock))},addReview(s,a){const p=s.items.find(p=>p.id===a.payload.id);if(p){p.reviewList=p.reviewList||[];if(a.payload.remove!==undefined){const [removed]=p.reviewList.splice(a.payload.remove,1);if(removed){const total=p.rating*p.reviews-removed.rating;p.reviews=Math.max(0,p.reviews-1);p.rating=p.reviews?Math.max(0,Math.min(5,Number((total/p.reviews).toFixed(1)))):0}return}p.reviewList.unshift(a.payload.review);p.reviews=(p.reviews||0)+1;p.rating=Number((((p.rating||0)*(p.reviews-1)+a.payload.review.rating)/p.reviews).toFixed(1))}}}});
const categoriesSlice=createSlice({name:'categories',initialState:loadState().categories,reducers:{replaceCategories(s,a){s.items=a.payload},saveCategory(s,a){const i=s.items.findIndex(c=>c.name.toLowerCase()===a.payload.name.toLowerCase());i<0?s.items.push(a.payload):s.items[i]=a.payload},deleteCategory(s,a){s.items=s.items.filter(c=>c.name!==a.payload)}}});
export const cartKey = line => JSON.stringify([line.productId,line.variant || '']);
const cartSlice=createSlice({name:'cart',initialState:loadState().cart,reducers:{
  replaceCart(state,{payload}){state.items=payload},
  addToCart(state,{payload}) {
    const {maxStock,...item}=payload;
    const quantity=item.qty||1;
    const inCart=state.items.filter(line=>line.productId===item.productId).reduce((sum,line)=>sum+line.qty,0);
    if(inCart+quantity>(maxStock??Infinity))return;
    const line=state.items.find(candidate=>cartKey(candidate)===cartKey(item));
    if(line)line.qty+=quantity;
    else state.items.push({...item,qty:quantity});
  },
  removeFromCart(state,{payload}){state.items=state.items.filter(line=>cartKey(line)!==payload)},
  setCartQty(state,{payload}){const line=state.items.find(item=>cartKey(item)===payload.key);if(line)line.qty=payload.qty},
  clearCart(state){state.items=[]}
}});
const wishlistSlice=createSlice({name:'wishlist',initialState:loadState().wishlist,reducers:{replaceWishlist(s,a){s.ids=a.payload},toggleWishlist(s,a){s.ids.includes(a.payload)?s.ids=s.ids.filter(id=>id!==a.payload):s.ids.push(a.payload)},removeWishlist(s,a){s.ids=s.ids.filter(id=>id!==a.payload)}}});
const vendorsSlice=createSlice({name:'vendors',initialState:loadState().vendors,reducers:{replaceVendors(s,a){s.items=a.payload},saveVendor(s,a){const i=s.items.findIndex(v=>v.id===a.payload.id);i<0?s.items.push(a.payload):s.items[i]=a.payload},setVendorStatus(s,a){const v=s.items.find(x=>x.id===a.payload.id);if(v){v.status=a.payload.status;v.reason=a.payload.reason||''}},deleteVendor(s,a){s.items=s.items.filter(v=>v.id!==a.payload)}}});
const adminSlice=createSlice({name:'admin',initialState:loadState().admin,reducers:{clearAdmin(){return starter.admin},saveCoupon(s,a){s.coupons.push(a.payload)},deleteCoupon(s,a){s.coupons=s.coupons.filter(c=>c.code!==a.payload)},addBanner(s,a){s.banners.push(a.payload)},deleteBanner(s,a){s.banners.splice(a.payload,1)},saveReport(s,a){s.reports.unshift(a.payload)},updateAdmin(s,a){Object.assign(s,a.payload)}}});
const ordersSlice=createSlice({name:'orders',initialState:loadState().orders,reducers:{replaceOrders(s,a){s.items=a.payload},upsertOrder(s,a){const i=s.items.findIndex(x=>String(x.id)===String(a.payload.id));i<0?s.items.unshift(a.payload):s.items[i]={...s.items[i],...a.payload}},placeOrder(s,a){s.items.unshift(a.payload)},setOrderStatus(s,a){const o=s.items.find(x=>x.id===a.payload.id);if(o)o.status=a.payload.status},saveOrderRequest(s,a){const o=s.items.find(x=>x.id===a.payload.id);if(o)o.request=a.payload.request}}});
const filtersSlice=createSlice({name:'filters',initialState:loadState().filters,reducers:{setFilter(s,a){Object.assign(s,a.payload);if(!('page'in a.payload))s.page=1},resetFilters(s){Object.assign(s,starter.filters)}}});
const notificationsSlice=createSlice({name:'notifications',initialState:loadState().notifications,reducers:{notify(s,a){s.items.unshift({id:nanoid(),message:a.payload.message||a.payload,type:a.payload.type||'success'});s.items=s.items.slice(0,4)},dismissNotice(s,a){s.items=s.items.filter(n=>n.id!==a.payload)}}});
export const {login,logout,register,saveAccount,replaceAccounts}=authSlice.actions;export const {replaceProducts,saveProduct,deleteProduct,setProductStatus,updateInventory,addReview}=productsSlice.actions;export const {replaceCategories,saveCategory,deleteCategory}=categoriesSlice.actions;export const {addToCart,removeFromCart,setCartQty,clearCart,replaceCart}=cartSlice.actions;export const {replaceWishlist,toggleWishlist,removeWishlist}=wishlistSlice.actions;export const {replaceVendors,saveVendor,setVendorStatus,deleteVendor}=vendorsSlice.actions;export const {clearAdmin,saveCoupon,deleteCoupon,addBanner,deleteBanner,saveReport,updateAdmin}=adminSlice.actions;export const {replaceOrders,upsertOrder,placeOrder,setOrderStatus,saveOrderRequest}=ordersSlice.actions;export const {setFilter,resetFilters}=filtersSlice.actions;export const {notify,dismissNotice}=notificationsSlice.actions;
export const store=configureStore({reducer:{auth:authSlice.reducer,products:productsSlice.reducer,categories:categoriesSlice.reducer,cart:cartSlice.reducer,wishlist:wishlistSlice.reducer,vendors:vendorsSlice.reducer,admin:adminSlice.reducer,orders:ordersSlice.reducer,filters:filtersSlice.reducer,notifications:notificationsSlice.reducer},preloadedState:loadState()});
