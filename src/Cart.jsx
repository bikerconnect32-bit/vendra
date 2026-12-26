import './Cart.css'

export default function Cart({ items, onUpdate, onRemove, onCheckout, onContinue }) {
  const total = items.reduce(
    (sum, item) => sum + Number(item.price) * item.quantity,
    0
  )

  return (
    <section className="cart-page section">
      <button className="cart-back" onClick={onContinue}>
        ← Continue shopping
      </button>

      <h1>Your Shopping Bag</h1>
      <p>{items.length} product(s) in your bag</p>

      {items.length === 0 ? (
        <div className="cart-empty">
          <h2>Your bag is empty</h2>
          <button onClick={onContinue}>Explore clothing</button>
        </div>
      ) : (
        <>
          <div className="cart-items">
            {items.map(item => (
              <article className="cart-item" key={item.cartKey}>
                <img src={item.image} alt={item.name} />

                <div className="cart-item-info">
                  <h3>{item.name}</h3>
                  <p>{item.shop}</p>
                  <strong>₹{Number(item.price).toLocaleString('en-IN')}</strong>

                  <div className="cart-quantity">
                    <button onClick={() => onUpdate(item.cartKey, -1)}>−</button>
                    <span>{item.quantity}</span>
                    <button onClick={() => onUpdate(item.cartKey, 1)}>+</button>
                  </div>

                  <button
                    className="cart-remove"
                    onClick={() => onRemove(item.cartKey)}
                  >
                    Remove
                  </button>
                </div>
              </article>
            ))}
          </div>

          <div className="cart-summary">
            <h2>Order Summary</h2>
            <p>Subtotal <strong>₹{total.toLocaleString('en-IN')}</strong></p>
            <p>Shipping <strong>Calculated at checkout</strong></p>
            <h3>Total ₹{total.toLocaleString('en-IN')}</h3>
            <button onClick={onCheckout}>Proceed to checkout</button>
          </div>
        </>
      )}
    </section>
  )
}