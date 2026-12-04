
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';

interface OrderItem {
  id?: number;
  productId?: number;
  productName?: string;
  product?: {
    id?: number;
    name?: string;
  };
  quantity?: number;
  unitPrice?: number | string;
  totalAmount?: number | string;
}

interface Order {
  id: number;
  productId?: number;
  productName?: string;
  quantity?: number;
  unitPrice?: number | string;
  totalAmount?: number | string;
  status?: string;
  createdAt?: string;
  items?: OrderItem[];
}

interface ApiError {
  response?: {
    data?: {
      message?: string;
    };
  };
}

function extractOrders(response: unknown): Order[] {
  if (Array.isArray(response)) return response;

  if (!response || typeof response !== 'object') return [];

  const data = response as Record<string, unknown>;

  if (Array.isArray(data.orders)) return data.orders as Order[];
  if (Array.isArray(data.data)) return data.data as Order[];
  if (Array.isArray(data.result)) return data.result as Order[];

  if (data.data && typeof data.data === 'object') {
    return extractOrders(data.data);
  }

  return [];
}

function formatPrice(value: number | string | undefined) {
  const amount = Number(value ?? 0);

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

function getErrorMessage(error: unknown) {
  const apiError = error as ApiError;

  return (
    apiError.response?.data?.message ||
    (error instanceof Error
      ? error.message
      : 'Something went wrong.')
  );
}

function getStatusClass(status?: string) {
  switch (status?.toUpperCase()) {
    case 'CONFIRMED':
    case 'COMPLETED':
    case 'PAID':
      return 'status-confirmed';
    case 'PENDING':
      return 'status-pending';
    case 'CANCELLED':
    case 'FAILED':
      return 'status-cancelled';
    default:
      return 'status-default';
  }
}

export default function Orders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const response = await api.get('/orders');

      console.log('Orders API response:', response.data);

      setOrders(extractOrders(response.data));
    } catch (err) {
      console.error('Orders API error:', err);
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleCancelOrder = async (order: Order) => {
    if (order.status?.toUpperCase() === 'CANCELLED') return;

    const confirmed = window.confirm(
      `Are you sure you want to cancel order #${order.id}?`,
    );

    if (!confirmed) return;

    try {
      setCancellingId(order.id);

      // Confirm this endpoint against your NestJS OrdersController.
      await api.patch(`/orders/${order.id}/cancel`);

      alert('Order cancelled successfully!');

      setSelectedOrder(null);
      await fetchOrders();
    } catch (err) {
      console.error('Cancel order error:', err);

      alert(getErrorMessage(err));
    } finally {
      setCancellingId(null);
    }
  };

  if (loading) {
    return (
      <div className="orders-container">
        <h2>My Orders</h2>
        <p>Loading your orders...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="orders-container">
        <h2>My Orders</h2>
        <div className="orders-error">
          <p>{error}</p>
          <button onClick={fetchOrders}>Retry</button>
        </div>
      </div>
    );
  }

  return (
    <div className="orders-container">
      <div className="orders-header">
        <div>
          <h2>My Orders</h2>
          <p>Track and manage your purchases.</p>
          <Link to="/ai-chat">AI Assistant</Link>
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          <button onClick={fetchOrders}>Refresh</button>

          <Link to="/products" className="shop-button">
            Continue Shopping
          </Link>
        </div>
      </div>

      <div className="orders-count">
        Total Orders: {orders.length}
      </div>

      {orders.length === 0 ? (
        <div className="empty-orders">
          <h3>No orders yet!</h3>
          <p>You haven't placed any orders.</p>

          <Link to="/products" className="shop-button">
            Browse Products
          </Link>
        </div>
      ) : (
        <div className="orders-list">
          {orders.map((order) => {
            const items = order.items ?? [];

            const productName =
              order.productName ||
              items.map(
                item =>
                  item.productName ||
                  item.product?.name ||
                  `Product #${item.productId ?? item.product?.id ?? ''}`
              ).join(', ') ||
              `Product #${order.productId ?? ''}`;

            const quantity =
              order.quantity ??
              items.reduce(
                (total, item) => total + (item.quantity ?? 0),
                0
              );

            const total =
              order.totalAmount ??
              items.reduce(
                (sum, item) =>
                  sum +
                  Number(
                    item.totalAmount ??
                    Number(item.unitPrice ?? 0) *
                    Number(item.quantity ?? 0)
                  ),
                0
              );

            const isCancelled =
              order.status?.toUpperCase() === 'CANCELLED';

            return (
              <div className="order-card" key={order.id}>
                <div className="order-top">
                  <div>
                    <span className="order-label">Order ID</span>
                    <h3>#{order.id}</h3>
                  </div>

                  <span
                    className={`order-status ${getStatusClass(order.status)}`}
                  >
                    {order.status || 'UNKNOWN'}
                  </span>
                </div>

                <div className="order-details">
                  <div>
                    <span className="order-label">Product</span>
                    <p>{productName}</p>
                  </div>

                  <div>
                    <span className="order-label">Quantity</span>
                    <p>{quantity}</p>
                  </div>

                  <div>
                    <span className="order-label">Total Amount</span>
                    <p className="order-price">{formatPrice(total)}</p>
                  </div>

                  <div>
                    <span className="order-label">Order Date</span>
                    <p>
                      {order.createdAt &&
                      !Number.isNaN(Date.parse(order.createdAt))
                        ? new Date(order.createdAt).toLocaleDateString('en-IN')
                        : 'Not available'}
                    </p>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '10px', marginTop: '18px' }}>
                  <button onClick={() => setSelectedOrder(order)}>
                    View Details
                  </button>

                  {!isCancelled && (
                    <button
                      onClick={() => handleCancelOrder(order)}
                      disabled={cancellingId === order.id}
                    >
                      {cancellingId === order.id
                        ? 'Cancelling...'
                        : 'Cancel Order'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedOrder && (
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
          onClick={() => setSelectedOrder(null)}
        >
          <div
            style={{
              background: 'white',
              padding: '25px',
              borderRadius: '12px',
              width: '100%',
              maxWidth: '500px',
              maxHeight: '80vh',
              overflowY: 'auto',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2>Order Details</h2>
            <p>Order ID: #{selectedOrder.id}</p>
            <p>Status: {selectedOrder.status || 'UNKNOWN'}</p>

            <h3>Products</h3>

            {(selectedOrder.items ?? []).map((item, index) => (
              <div key={item.id ?? index}>
                <p>
                  {item.productName ||
                    item.product?.name ||
                    `Product #${item.productId ?? item.product?.id ?? ''}`}
                </p>
                <p>Quantity: {item.quantity ?? 0}</p>
                <p>
                  Price: {formatPrice(
                    item.totalAmount ??
                    Number(item.unitPrice ?? 0) * Number(item.quantity ?? 0)
                  )}
                </p>
                <hr />
              </div>
            ))}

            <p>
              Total: {formatPrice(
                selectedOrder.totalAmount ??
                selectedOrder.items?.reduce(
                  (sum, item) =>
                    sum +
                    Number(
                      item.totalAmount ??
                      Number(item.unitPrice ?? 0) * Number(item.quantity ?? 0)
                    ),
                  0
                )
              )}
            </p>

            <button onClick={() => setSelectedOrder(null)}>
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
