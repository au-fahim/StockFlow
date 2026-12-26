import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { CommerceController } from './commerce.controller';

const router = Router();
router.use(requireAuth);

router.get('/cart', CommerceController.getCart);
router.post('/cart/items', CommerceController.addCartItem);
router.patch('/cart/items/:itemId', CommerceController.updateCartItem);
router.delete('/cart/items/:itemId', CommerceController.removeCartItem);
router.delete('/cart', CommerceController.clearCart);

router.get('/wishlist', CommerceController.getWishlist);
router.post('/wishlist/items', CommerceController.addWishlistItem);
router.delete('/wishlist/items/:itemId', CommerceController.removeWishlistItem);

router.post('/checkout/quote', CommerceController.quoteCheckout);
router.post('/checkout', CommerceController.checkout);

export const CommerceRoutes = router;
