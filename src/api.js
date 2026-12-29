const configuredOrigin = import.meta.env.VITE_API_URL;
const apiOrigin = configuredOrigin ? new URL(configuredOrigin).origin : '';
// In local development, route through Vite's same-origin proxy to avoid browser CORS.
// Production builds call the API origin directly and require the API's CORS allowlist.
const apiBase = import.meta.env.DEV || import.meta.env.BASE_URL === '/'
  ? '/api/v1'
  : apiOrigin ? `${apiOrigin}/api/v1` : '';
const tunnelHeaders = apiOrigin && new URL(apiOrigin).hostname.endsWith('.ngrok-free.dev')
  ? { 'ngrok-skip-browser-warning': 'true' } : {};
let bearerToken;
const responseCache = new Map();
const pendingRequests = new Map();
const CACHE_PREFIX = 'vashistreet-api-cache:';
const MAX_STALE_MS = 24 * 60 * 60 * 1000;

function readCachedResponse(url, ttl) {
  let cached = responseCache.get(url);
  if (!cached) {
    try {
      const value = sessionStorage.getItem(CACHE_PREFIX + url);
      if (value) cached = JSON.parse(value);
    } catch {}
    if (cached) responseCache.set(url, cached);
  }
  if (!cached || Date.now() - cached.savedAt > Math.max(ttl, MAX_STALE_MS)) return null;
  return { ...cached, fresh: Date.now() - cached.savedAt <= ttl };
}

function storeCachedResponse(url, data) {
  const cached = { savedAt: Date.now(), data };
  responseCache.set(url, cached);
  try { sessionStorage.setItem(CACHE_PREFIX + url, JSON.stringify(cached)); } catch {}
}

export function clearApiCache() {
  responseCache.clear();
  try {
    for (let index = sessionStorage.length - 1; index >= 0; index -= 1) {
      const key = sessionStorage.key(index);
      if (key?.startsWith(CACHE_PREFIX)) sessionStorage.removeItem(key);
    }
  } catch {}
}

const imageUrl = value => {
  const raw = typeof value === 'string' ? value : value?.url || value?.public_url || value?.full_url || value?.image_url || value?.image_path || value?.file_path || value?.path || value?.src || (value?.uuid ? `${apiBase}/images/${encodeURIComponent(value.uuid)}` : '');
  if (!raw) return '';
  if (/^(?:data:|https?:\/\/)/i.test(raw)) return raw;
  if (apiOrigin && /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(raw)) return `${apiBase}/images/${encodeURIComponent(raw)}`;
  if (apiOrigin) return new URL(raw, `${apiOrigin}/`).toString();
  return raw;
};

export function setApiToken(token) { bearerToken = token || undefined; }
export function getApiToken() { return bearerToken; }
export function hasApiConfig() { return Boolean(apiBase); }

async function sendRequest(url, { method, body, auth, file }) {
  if (!apiBase) throw new Error('API URL is not configured. Set VITE_API_URL and restart the app.');
  if (auth && !bearerToken) {
    window.dispatchEvent(new Event('marketplace:unauthorized'));
    throw Object.assign(new Error('Sign in to continue.'), { status: 401, fields: {} });
  }
  const headers = { Accept: 'application/json', ...tunnelHeaders };
  if (auth) headers.Authorization = `Bearer ${bearerToken}`;
  let requestBody = body;
  if (body !== undefined && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    requestBody = JSON.stringify(body);
  }
  let response;
  try {
    response = await fetch(url, {
      method, headers, body: requestBody,
    });
  } catch (cause) {
    throw Object.assign(new Error('Could not connect to the marketplace API. Check the API host, DNS, network, and CORS settings.'), { cause });
  }
  if (response.ok && file) return response.blob();
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && auth) { setApiToken(undefined); window.dispatchEvent(new Event('marketplace:unauthorized')); }
    throw Object.assign(new Error(data?.message || response.statusText || 'API request failed'), {
      status: response.status, fields: data?.errors || {},
    });
  }
  return data;
}

export async function api(path, { method = 'GET', body, auth = true, file = false, cacheTtl = 0 } = {}) {
  const url = `${apiBase}${path.startsWith('/') ? path : `/${path}`}`;
  const canCache = method === 'GET' && !auth && !file && cacheTtl > 0;
  if (!canCache) {
    const result = await sendRequest(url, { method, body, auth, file });
    if (method !== 'GET') clearApiCache();
    return result;
  }

  const cached = readCachedResponse(url, cacheTtl);
  if (cached?.fresh) return cached.data;
  if (pendingRequests.has(url)) return pendingRequests.get(url);

  const request = sendRequest(url, { method, body, auth, file })
    .then(data => { storeCachedResponse(url, data); return data; })
    .catch(error => {
      if (cached) return cached.data;
      throw error;
    })
    .finally(() => pendingRequests.delete(url));
  pendingRequests.set(url, request);
  return request;
}

export function unwrapList(response) {
  const value = response?.data ?? response;
  return Array.isArray(value) ? value : [];
}

export function mapProduct(product) {
  const images = Array.isArray(product.images) ? product.images : Array.isArray(product.media) ? product.media : [];
  return {
    ...product,
    id: product.id,
    slug: product.slug,
    title: product.name,
    category: (typeof product.category === 'string' ? product.category : product.category?.name || product.category?.title) || product.category_name || product.category?.data?.name || 'Products',
    categoryId: product.category_id || product.category?.id || product.category?.data?.id,
    subcategory: (typeof product.subcategory === 'string' ? product.subcategory : product.subcategory?.name || product.subcategory?.title) || product.subcategory_name || product.sub_category?.name || '',
    subcategoryId: product.subcategory_id || product.subcategory?.id || product.sub_category?.id,
    price: Number(product.price || 0),
    oldPrice: product.compare_at_price ? Number(product.compare_at_price) : undefined,
    rating: Number(product.rating_average || product.rating || 0),
    reviews: Number(product.reviews_count || product.rating_count || 0),
    vendor: product.vendor?.business_name || product.vendor_name || '',
    stock: Number(product.stock ?? product.quantity ?? 0),
    status: product.is_active === false ? 'hidden' : (product.status || 'approved'),
    sizes: [...new Set([product.variant_size, ...(product.variants || []).map(option => option.variant_size)].filter(Boolean))],
    colors: [...new Set([product.variant_color, ...(product.variants || []).map(option => option.variant_color)].filter(Boolean))],
    image: imageUrl(product.image) || imageUrl(product.image_url) || imageUrl(product.thumbnail_url) || imageUrl(product.thumbnail) || imageUrl(product.main_image) || imageUrl(product.primary_image) || imageUrl(images[0]) || '',
    tag: product.is_new ? 'Just landed' : '',
  };
}

export function mapCategory(category) {
  const nestedChildren = category.children?.data || category.children || category.subcategories?.data || category.subcategories || category.sub_categories || [];
  return {
    ...category,
    name: category.name,
    image: imageUrl(category.image) || imageUrl(category.image_url) || imageUrl(category.cover_image) || imageUrl(category.banner_image),
    subs: (Array.isArray(nestedChildren) ? nestedChildren : []).map(child => child.name || child.title).filter(Boolean),
    subIds: (Array.isArray(nestedChildren) ? nestedChildren : []).map(child => child.id).filter(id => id != null),
  };
}

export function mapAccount(user) {
  if (!user) return null;
  const roles = { super_admin: 'admin', customer: 'customer', vendor: 'vendor' };
  return { ...user, name: [user.first_name, user.last_name].filter(Boolean).join(' ') || user.name || user.email,
    role: roles[user.role] || user.role, vendorId: user.vendor?.id || user.vendor_id };
}

export function mapCart(response) {
  const cart = response?.data ?? response;
  return (cart?.items || []).map(item => {
    const product = item.product || {};
    return { id:item.id, productId:item.product_id || product.id, title:product.name || item.name || '',
      price:Number(item.unit_price ?? product.price ?? item.price ?? 0), image:product.image || product.images?.[0]?.url || '',
      variant:item.variant_label || '', qty:Number(item.quantity || 0), product:mapProduct(product) };
  });
}

export function mapOrder(order) {
  const vendorOrders = order.vendor_orders || [];
  const lines = vendorOrders.flatMap(part => (part.items || []).map(item => ({
    ...item, orderItemId:item.id, productId:item.product_id || item.product?.id, title:item.product?.name || item.name || '',
    qty:Number(item.quantity || 0), price:Number(item.unit_price ?? item.price ?? 0), variant:item.variant_label||item.variant?.label||'', vendorOrderId:part.id,
    vendor:part.vendor?.business_name || part.vendor?.name || '', status:part.status,carrier:part.carrier,tracking_number:part.tracking_number,
  })));
  const rawStatus = vendorOrders.length ? vendorOrders.every(part=>part.status==='delivered') ? 'delivered' : vendorOrders[0].status : order.status;
  const status = ({pending:'Processing',confirmed:'Confirmed',shipped:'Shipped',delivered:'Delivered',cancelled:'Cancelled',failed:'Failed'})[String(rawStatus||'').toLowerCase()] || rawStatus;
  return { ...order, id:String(order.id), customerId:order.customer_id, customer:order.customer?.name || order.customer?.email || '',
    date:order.created_at?.slice(0,10) || order.date || '', total:Number(order.total ?? order.grand_total ?? 0), status, lines,
    delivery:order.address || order.shipping_address, request:null };
}
export function mapAddress(address) {
  return { ...address, name:address.full_name || '', address:address.address_line1 || '', pin:address.postal_code || '' };
}

export const unwrapResource = response => response?.data ?? response;

// Endpoint groups mirror the API reference so portal screens share one request path.
export const endpoints = {
  health:()=>api('/health',{auth:false}),
  auth:{login:(body)=>api('/auth/login',{method:'POST',auth:false,body}),me:()=>api('/auth/me'),logout:()=>api('/auth/logout',{method:'POST'}),register:(body)=>api('/auth/register',{method:'POST',auth:false,body}),vendorRegister:(body)=>api('/auth/vendor/register',{method:'POST',auth:false,body}),forgot:(body)=>api('/auth/forgot-password',{method:'POST',auth:false,body}),reset:(body)=>api('/auth/reset-password',{method:'POST',auth:false,body}),resendEmail:()=>api('/auth/email/resend',{method:'POST'}),verifyEmail:(id,hash,query='')=>api('/auth/email/verify/'+encodeURIComponent(id)+'/'+encodeURIComponent(hash)+query,{auth:false})},
  products:{list:(query='')=>api('/products'+query,{auth:false,cacheTtl:60_000}),show:(slug)=>api('/products/'+encodeURIComponent(slug),{auth:false,cacheTtl:120_000}),reviews:(slug,query='')=>api('/products/'+encodeURIComponent(slug)+'/reviews'+query,{auth:false,cacheTtl:60_000}),latest:(query='')=>api('/latest-arrivals'+query,{auth:false,cacheTtl:45_000}),related:(slug,query='')=>api('/products/'+encodeURIComponent(slug)+'/recommendations'+query,{auth:false,cacheTtl:120_000})},
  categories:{list:()=>api('/categories',{auth:false,cacheTtl:300_000}),show:(slug)=>api('/categories/'+encodeURIComponent(slug),{auth:false,cacheTtl:300_000})},
  cart:{show:()=>api('/cart'),clear:()=>api('/cart',{method:'DELETE'}),add:(body)=>api('/cart/items',{method:'POST',body}),update:(id,body)=>api('/cart/items/'+id,{method:'PUT',body}),remove:(id)=>api('/cart/items/'+id,{method:'DELETE'}),merge:(body)=>api('/cart/merge',{method:'POST',body})},
  addresses:{list:()=>api('/addresses'),show:(id)=>api('/addresses/'+id),create:(body)=>api('/addresses',{method:'POST',body}),update:(id,body,method='PATCH')=>api('/addresses/'+id,{method,body}),remove:(id)=>api('/addresses/'+id,{method:'DELETE'}),setDefault:(id)=>api('/addresses/'+id+'/default',{method:'PATCH'})},
  checkout:(query)=>api('/checkout'+query),orders:{list:()=>api('/orders'),show:(id)=>api('/orders/'+id),create:(body)=>api('/orders',{method:'POST',body}),cancel:(id,body)=>api('/orders/'+id+'/cancel',{method:'POST',body}),invoice:(id)=>api('/orders/'+id+'/invoice',{file:true})},
  profile:{update:(body)=>api('/profile',{method:'PUT',body}),password:(body)=>api('/profile/password',{method:'PUT',body})},
  wishlist:{list:()=>api('/wishlist'),ids:()=>api('/wishlist/ids'),add:(body)=>api('/wishlist',{method:'POST',body}),remove:(id)=>api('/wishlist/'+id,{method:'DELETE'}),moveToCart:(id)=>api('/wishlist/'+id+'/move-to-cart',{method:'POST'})},
  reviews:{eligible:()=>api('/reviews/eligible'),mine:()=>api('/reviews/mine'),create:(body)=>api('/reviews',{method:'POST',body}),update:(id,body)=>api('/reviews/'+id,{method:'PUT',body}),remove:(id)=>api('/reviews/'+id,{method:'DELETE'})},
  returns:{list:()=>api('/returns'),create:(body)=>api('/returns',{method:'POST',body})},
  history:{list:(query='')=>api('/recently-viewed'+query),add:(body)=>api('/recently-viewed',{method:'POST',body}),remove:(id)=>api('/recently-viewed/'+id,{method:'DELETE'}),clear:()=>api('/recently-viewed',{method:'DELETE'})},
  recommendations:(query='')=>api('/recommendations'+query),image:(uuid)=>api('/images/'+encodeURIComponent(uuid),{auth:false,file:true}),
  vendor:{dashboard:(query='')=>api('/vendor/dashboard'+query),orders:(query='')=>api('/vendor/orders'+query),counts:()=>api('/vendor/orders/counts'),order:(id)=>api('/vendor/orders/'+id),updateOrder:(id,body)=>api('/vendor/orders/'+id+'/status',{method:'PATCH',body}),products:(query='')=>api('/vendor/products'+query),product:(id)=>api('/vendor/products/'+id),saveProduct:(body,id)=>api('/vendor/products'+(id?'/'+id:''),{method:id?'PUT':'POST',body}),deleteProduct:(id)=>api('/vendor/products/'+id,{method:'DELETE'}),uploadImages:(id,form)=>api('/vendor/products/'+id+'/images',{method:'POST',body:form}),deleteImage:(id,image)=>api('/vendor/products/'+id+'/images/'+image,{method:'DELETE'}),primaryImage:(id,image)=>api('/vendor/products/'+id+'/images/'+image+'/primary',{method:'PATCH'}),reviews:(query='')=>api('/vendor/reviews'+query),reply:(id,body)=>api('/vendor/reviews/'+id+'/reply',{method:'PUT',body}),removeReply:(id)=>api('/vendor/reviews/'+id+'/reply',{method:'DELETE'})},
  admin:{dashboard:()=>api('/admin/dashboard'),customers:(query='')=>api('/admin/customers'+query),customer:(id)=>api('/admin/customers/'+id),updateCustomer:(id,body)=>api('/admin/customers/'+id,{method:'PATCH',body}),deleteCustomer:(id)=>api('/admin/customers/'+id,{method:'DELETE'}),customerStatus:(id,body)=>api('/admin/customers/'+id+'/status',{method:'PATCH',body}),vendors:(query='')=>api('/admin/vendors'+query),vendor:(id)=>api('/admin/vendors/'+id),updateVendor:(id,body)=>api('/admin/vendors/'+id,{method:'PATCH',body}),deleteVendor:(id)=>api('/admin/vendors/'+id,{method:'DELETE'}),vendorAction:(id,action,body={})=>api('/admin/vendors/'+id+'/'+action,{method:'PATCH',body}),products:(query='')=>api('/admin/products'+query),product:(id)=>api('/admin/products/'+id),updateProduct:(id,body)=>api('/admin/products/'+id,{method:'PATCH',body}),deleteProduct:(id)=>api('/admin/products/'+id,{method:'DELETE'}),productAction:(id,action,body={})=>api('/admin/products/'+id+'/'+action,{method:'PATCH',body}),categories:(query='')=>api('/admin/categories'+query),category:(id)=>api('/admin/categories/'+id),saveCategory:(id,body)=>api('/admin/categories'+(id?'/'+id:''),{method:id?'PATCH':'POST',body}),deleteCategory:(id)=>api('/admin/categories/'+id,{method:'DELETE'}),coupons:(query='')=>api('/admin/coupons'+query),coupon:(id)=>api('/admin/coupons/'+id),saveCoupon:(id,body)=>api('/admin/coupons'+(id?'/'+id:''),{method:id?'PATCH':'POST',body}),deleteCoupon:(id)=>api('/admin/coupons/'+id,{method:'DELETE'}),orders:(query='')=>api('/admin/orders'+query),order:(id)=>api('/admin/orders/'+id),updateOrder:(id,body)=>api('/admin/orders/'+id,{method:'PATCH',body}),deleteOrder:(id)=>api('/admin/orders/'+id,{method:'DELETE'}),invoice:(id)=>api('/admin/orders/'+id+'/invoice',{file:true}),payment:(id,body)=>api('/admin/orders/'+id+'/payment',{method:'PATCH',body}),vendorOrderStatus:(id,vendorOrderId,body)=>api('/admin/orders/'+id+'/vendor-orders/'+vendorOrderId+'/status',{method:'PATCH',body}),returns:()=>api('/admin/returns'),updateReturn:(id,body)=>api('/admin/returns/'+id,{method:'PATCH',body}),reviews:(query='')=>api('/admin/reviews'+query),reviewStatus:(id,body)=>api('/admin/reviews/'+id+'/status',{method:'PATCH',body}),deleteReview:(id)=>api('/admin/reviews/'+id,{method:'DELETE'}),report:(name,query='')=>api('/admin/reports/'+name+query,{file:query.includes('format=csv')}),arrivalSetting:()=>api('/admin/settings/latest-arrivals'),saveArrivalSetting:(body)=>api('/admin/settings/latest-arrivals',{method:'PUT',body})}
};
