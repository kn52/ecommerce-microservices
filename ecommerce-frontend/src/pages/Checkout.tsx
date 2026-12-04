
import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import api from '../api/axios';

export default function Checkout() {
  const { items, clearCart } = useCart();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const total = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );

  const handleCheckout = async () => {
    if (items.length === 0) return;

    setLoading(true);
    setError('');

    try {
      // Create orders for each cart item
      const createdOrders = [];

      for (const item of items) {
        const response = await api.post('/orders', {
          productId: item.id,
          quantity: item.quantity,
        });

        createdOrders.push(response.data);
      }

      // Process payment for each order
      for (const order of createdOrders) {
        await api.post('/payments', {
          orderId: order.id,
        });
      }

      clearCart();
      navigate('/orders');
    } catch (err) {
      console.error('Checkout failed:', err);
      setError(
        'Checkout failed. Please check your orders and payments before retrying.',
      );
    } finally {
      setLoading(false);
    }
  };

  if (items.length === 0) {
    return (
      <main style={{ padding: '30px' }}>
        <h1>Your cart is empty</h1>
        <Link to="/products">Continue Shopping</Link>
      </main>
    );
  }

  return (
    <main style={{ padding: '30px' }}>
      <h1>Checkout</h1>
      <Link to="/ai-chat">AI Assistant</Link>

      {items.map((item) => (
        <div key={item.id}>
          <p>
            {item.name} × {item.quantity}
          </p>
          <p>
            ₹{(item.price * item.quantity).toFixed(2)}
          </p>
        </div>
      ))}

      <h2>Total: ₹{total.toFixed(2)}</h2>

      {error && <p style={{ color: 'red' }}>{error}</p>}

      <button
        onClick={handleCheckout}
        disabled={loading}
      >
        {loading ? 'Processing...' : 'Place Order & Pay'}
      </button>
    </main>
  );
}
