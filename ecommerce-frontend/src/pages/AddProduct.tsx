
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/axios';

export default function AddProduct() {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    name: '',
    description: '',
    price: '',
    stock: '',
  });

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (
      !form.name.trim() ||
      !form.description.trim() ||
      Number(form.price) <= 0 ||
      !Number.isInteger(Number(form.stock)) ||
      Number(form.stock) < 0
    ) {
      setError('Please enter valid product details.');
      return;
    }

    try {
      setLoading(true);

      const response = await api.post('/products', {
        name: form.name.trim(),
        description: form.description.trim(),
        price: Number(form.price),
        stock: Number(form.stock),
      });

      console.log('Product created:', response.data);

      alert('Product added successfully!');
      navigate('/products');
    } catch (err: any) {
      console.error('Add product error:', err.response?.data || err);

      setError(
        err.response?.data?.message ||
        'Unable to add product. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="add-product-container">
      <h2>Add New Product</h2>
      <p>Create a new product for your store.</p>
      <Link to="/ai-chat">AI Assistant</Link>

      {error && <div className="form-error">{error}</div>}

      <form onSubmit={handleSubmit} className="product-form">
        <label>Product Name</label>
        <input
          name="name"
          value={form.name}
          onChange={handleChange}
          placeholder="Enter product name"
          required
        />

        <label>Description</label>
        <textarea
          name="description"
          value={form.description}
          onChange={handleChange}
          placeholder="Enter product description"
          required
        />

        <label>Price (₹)</label>
        <input
          type="number"
          name="price"
          value={form.price}
          onChange={handleChange}
          placeholder="Enter price"
          min="0.01"
          step="0.01"
          required
        />

        <label>Stock Quantity</label>
        <input
          type="number"
          name="stock"
          value={form.stock}
          onChange={handleChange}
          placeholder="Enter stock quantity"
          min="0"
          step="1"
          required
        />

        <button type="submit" disabled={loading}>
          {loading ? 'Adding Product...' : 'Add Product'}
        </button>

        <button
          type="button"
          className="cancel-button"
          onClick={() => navigate('/products')}
        >
          Cancel
        </button>
      </form>
    </div>
  );
}
