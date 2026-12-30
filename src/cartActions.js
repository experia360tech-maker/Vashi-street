import { addToCart, notify, replaceCart } from './store.js';
import { endpoints, mapCart } from './api.js';

export async function addPiece(dispatch,product,variant,qty,available,customer,go) {
  if(qty>available)return dispatch(notify({type:'error',message:'You have reached the available stock for this piece.'}));
  if(!customer){dispatch(addToCart({productId:product.id,title:product.title,price:product.price,image:product.image,variant,qty,maxStock:product.stock}));dispatch(notify('Added to your bag. Sign in to sync it.'));return}
  try{await endpoints.cart.add({product_id:Number(product.id),quantity:qty});dispatch(replaceCart(mapCart(await endpoints.cart.show())));dispatch(notify('Added to your bag'));}
  catch(err){dispatch(notify({type:'error',message:err.message}))}
}
