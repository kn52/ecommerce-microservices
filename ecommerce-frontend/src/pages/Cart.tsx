
import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useNavigate } from 'react-router-dom';


export default function Cart() {
  const { items, removeFromCart, updateQuantity } = useCart();
  const navigate = useNavigate();

  const total = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );

  return (
    <div style={{ padding: '30px', color: '#222' }}>
      <h1>Shopping Cart</h1>
      <Link to="/ai-chat">AI Assistant</Link>

      <Link to="/products">Continue Shopping</Link>

      {items.length === 0 ? (
        <h2>Your cart is empty.</h2>
      ) : (
        <>
          {items.map((item) => (
            <div
              key={item.id}
              style={{
                border: '1px solid #ccc',
                padding: '15px',
                margin: '15px 0',
                borderRadius: '8px',
              }}
            >
              <h3>{item.name}</h3>

              <p>Price: ₹{item.price.toFixed(2)}</p>

              <button
                disabled={item.quantity <= 1}
                onClick={() =>
                  updateQuantity(item.id, item.quantity - 1)
                }
              >
                -
              </button>

              <span style={{ margin: '0 12px' }}>
                {item.quantity}
              </span>

              <button
                disabled={item.quantity >= item.stock}
                onClick={() =>
                  updateQuantity(item.id, item.quantity + 1)
                }
              >
                +
              </button>

              <button
                style={{ marginLeft: '15px' }}
                onClick={() => removeFromCart(item.id)}
              >
                Remove
              </button>

              <p>
                Subtotal: ₹
                {(item.price * item.quantity).toFixed(2)}
              </p>
            </div>
          ))}

          <h2>Total: ₹{total.toFixed(2)}</h2>

          <button
            onClick={() => navigate('/checkout')}
            disabled={items.length === 0}
          >
            Proceed to Checkout
          </button>
        </>
      )}
    </div>
  );
}
