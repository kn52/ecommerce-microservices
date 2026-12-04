
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import { useCart } from '../context/CartContext';

interface Product {
  id: number;
  name: string;
  description?: string;
  price: number | string;
  stock: number;
}

export default function Products() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    description: '',
    price: '',
    stock: '',
  });

  const { addToCart, items } = useCart();

  const fetchProducts = async () => {
    try {
      setLoading(true);
      setError('');

      const response = await api.get<Product[]>('/products');
      setProducts(response.data);
    } catch (err) {
      console.error('Failed to fetch products:', err);
      setError('Unable to load products. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const cartCount = items.reduce(
    (total, item) => total + item.quantity,
    0,
  );

  const handleAddToCart = (product: Product) => {
    addToCart({
      id: product.id,
      name: product.name,
      price: Number(product.price),
      stock: product.stock,
    });
  };

  const handleEdit = (product: Product) => {
    setEditingId(product.id);

    setForm({
      name: product.name,
      description: product.description || '',
      price: String(product.price),
      stock: String(product.stock),
    });
  };

  const handleUpdate = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (
      !form.name.trim() ||
      !form.description.trim() ||
      !Number.isFinite(Number(form.price)) ||
      Number(form.price) <= 0 ||
      !Number.isInteger(Number(form.stock)) ||
      Number(form.stock) < 0
    ) {
      alert('Please enter valid product details.');
      return;
    }

    try {
      setSaving(true);

      await api.patch(`/products/${editingId}`, {
        name: form.name.trim(),
        description: form.description.trim(),
        price: Number(form.price),
        stock: Number(form.stock),
      });

      alert('Product updated successfully!');

      setEditingId(null);
      await fetchProducts();
    } catch (err: any) {
      console.error('Update product error:', err.response?.data || err);

      alert(
        err.response?.data?.message ||
        'Unable to update product.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (product: Product) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${product.name}"?`,
    );

    if (!confirmed) return;

    try {
      await api.delete(`/products/${product.id}`);

      alert('Product deleted successfully!');

      await fetchProducts();
    } catch (err: any) {
      console.error('Delete product error:', err.response?.data || err);

      alert(
        err.response?.data?.message ||
        'Unable to delete product.',
      );
    }
  };

  if (loading) {
    return <h2>Loading products...</h2>;
  }

  if (error) {
    return (
      <div style={{ padding: '20px' }}>
        <p>{error}</p>
        <button onClick={fetchProducts}>Retry</button>
      </div>
    );
  }

  return (
    <div style={{ padding: '20px' }}>
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '25px',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <h2>Products</h2>

        <div style={{ display: 'flex', gap: '15px' }}>
          <Link to="/ai-chat">AI Assistant</Link>
          <Link to="/products/add">
            + Add Product
          </Link>

          <Link to="/orders">
            Orders
          </Link>

          <Link to="/cart">
            Cart ({cartCount})
          </Link>
        </div>
      </header>

      {products.length === 0 ? (
        <p>No products available.</p>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '20px',
          }}
        >
          {products.map((product) => {
            const cartItem = items.find(
              (item) => item.id === product.id,
            );

            return (
              <div
                key={product.id}
                style={{
                  border: '1px solid #ddd',
                  borderRadius: '8px',
                  padding: '16px',
                }}
              >
                <h2>{product.name}</h2>

                <p>
                  {product.description || 'No description available.'}
                </p>

                <h3>₹{Number(product.price).toFixed(2)}</h3>

                <p>Available Stock: {product.stock}</p>

                {cartItem && (
                  <p>In Cart: {cartItem.quantity}</p>
                )}

                <button
                  disabled={
                    product.stock < 1 ||
                    (cartItem?.quantity ?? 0) >= product.stock
                  }
                  onClick={() => handleAddToCart(product)}
                >
                  {product.stock < 1
                    ? 'Out of Stock'
                    : (cartItem?.quantity ?? 0) >= product.stock
                      ? 'Stock Limit Reached'
                      : 'Add to Cart'}
                </button>

                <div
                  style={{
                    display: 'flex',
                    gap: '10px',
                    marginTop: '15px',
                  }}
                >
                  <button onClick={() => handleEdit(product)}>
                    Edit
                  </button>

                  <button
                    onClick={() => handleDelete(product)}
                    style={{
                      background: '#dc2626',
                      color: 'white',
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editingId !== null && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            padding: '20px',
            zIndex: 1000,
          }}
        >
          <form
            onSubmit={handleUpdate}
            style={{
              background: 'white',
              padding: '25px',
              borderRadius: '10px',
              width: '100%',
              maxWidth: '450px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <h2>Edit Product</h2>

            <label>Product Name</label>
            <input
              value={form.name}
              onChange={(e) =>
                setForm({ ...form, name: e.target.value })
              }
              required
            />

            <label>Description</label>
            <textarea
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              required
            />

            <label>Price</label>
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={form.price}
              onChange={(e) =>
                setForm({ ...form, price: e.target.value })
              }
              required
            />

            <label>Stock</label>
            <input
              type="number"
              min="0"
              step="1"
              value={form.stock}
              onChange={(e) =>
                setForm({ ...form, stock: e.target.value })
              }
              required
            />

            <button type="submit" disabled={saving}>
              {saving ? 'Updating...' : 'Update Product'}
            </button>

            <button
              type="button"
              onClick={() => setEditingId(null)}
              disabled={saving}
            >
              Cancel
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
