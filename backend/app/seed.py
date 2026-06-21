"""
Seed Data Script — Creates a sample restaurant with realistic Indian restaurant data.
Run with: python -m app.seed
"""

import asyncio
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import async_session_factory, init_db
from app.core.restaurants.models import Restaurant
from app.core.branches.models import Branch
from app.core.auth.models import User, RoleEnum
from app.core.tables.models import Table, TableStatus
from app.core.menu.models import MenuCategory, MenuItem, MenuVariant, Modifier
from app.core.orders.models import Order, OrderItem, OrderType, OrderStatus, OrderItemStatus
from app.utils.security import hash_password


async def seed():
    """Seed database with sample restaurant data."""
    await init_db()

    async with async_session_factory() as db:
        # ── 1. Restaurant ─────────────────────────────────────
        restaurant = Restaurant(
            name="Spice Garden",
            slug="spice-garden",
            business_type="restaurant",
            gst_number="29ABCDE1234F1Z5",
            phone="9876543210",
            email="owner@spicegarden.com",
            address="123 MG Road, Indiranagar",
            city="Bangalore",
            state="Karnataka",
            pincode="560038",
            currency="INR",
            settings={
                "receipt_header": "Spice Garden",
                "receipt_footer": "Thank you for dining with us! Visit again.",
                "tax_config": {"cgst": 2.5, "sgst": 2.5},
                "business_hours": {"open": "11:00", "close": "23:00"},
                "order_prefix": "SG",
                "invoice_prefix": "SGI",
            },
        )
        db.add(restaurant)
        await db.flush()

        # ── 2. Branch ─────────────────────────────────────────
        branch = Branch(
            restaurant_id=restaurant.id,
            name="Indiranagar Branch",
            address="123 MG Road, Indiranagar",
            city="Bangalore",
            phone="9876543210",
        )
        db.add(branch)
        await db.flush()

        # ── 3. Users ──────────────────────────────────────────
        owner = User(
            email="owner@spicegarden.com",
            password_hash=hash_password("owner123"),
            full_name="Rajesh Kumar",
            phone="9876543210",
            role=RoleEnum.OWNER,
            restaurant_id=restaurant.id,
            branch_id=branch.id,
        )
        manager = User(
            email="manager@spicegarden.com",
            password_hash=hash_password("manager123"),
            full_name="Priya Sharma",
            phone="9876543211",
            role=RoleEnum.MANAGER,
            restaurant_id=restaurant.id,
            branch_id=branch.id,
        )
        cashier = User(
            email="cashier@spicegarden.com",
            password_hash=hash_password("cashier123"),
            full_name="Amit Patel",
            phone="9876543212",
            role=RoleEnum.CASHIER,
            restaurant_id=restaurant.id,
            branch_id=branch.id,
        )
        waiter = User(
            email="waiter@spicegarden.com",
            password_hash=hash_password("waiter123"),
            full_name="Suresh Nair",
            phone="9876543213",
            role=RoleEnum.WAITER,
            restaurant_id=restaurant.id,
            branch_id=branch.id,
        )
        chef = User(
            email="chef@spicegarden.com",
            password_hash=hash_password("chef123"),
            full_name="Mohammed Rizwan",
            phone="9876543214",
            role=RoleEnum.CHEF,
            restaurant_id=restaurant.id,
            branch_id=branch.id,
        )
        db.add_all([owner, manager, cashier, waiter, chef])
        await db.flush()

        # ── 4. Tables ─────────────────────────────────────────
        tables = []
        for i in range(1, 11):
            section = "Indoor" if i <= 6 else "Outdoor"
            capacity = 2 if i <= 3 else 4 if i <= 8 else 6
            table = Table(
                restaurant_id=restaurant.id,
                branch_id=branch.id,
                number=i,
                name=f"Table {i}",
                capacity=capacity,
                section=section,
                status=TableStatus.AVAILABLE,
            )
            tables.append(table)
        db.add_all(tables)
        await db.flush()

        # ── 5. Menu Categories ────────────────────────────────
        categories_data = [
            ("Starters", "Delicious appetizers to begin your meal", 1),
            ("Main Course", "Signature dishes from our kitchen", 2),
            ("Biryanis", "Aromatic rice dishes cooked to perfection", 3),
            ("Breads", "Freshly baked Indian breads", 4),
            ("Beverages", "Refreshing drinks and more", 5),
        ]
        categories = []
        for name, desc, order in categories_data:
            cat = MenuCategory(
                restaurant_id=restaurant.id,
                name=name,
                description=desc,
                sort_order=order,
            )
            categories.append(cat)
        db.add_all(categories)
        await db.flush()

        # ── 6. Menu Items ─────────────────────────────────────
        items_data = [
            # Starters
            (categories[0].id, "Paneer Tikka", "Marinated cottage cheese grilled in tandoor", 249, True, 15),
            (categories[0].id, "Chicken Tikka", "Tender chicken marinated and grilled", 299, False, 15),
            (categories[0].id, "Veg Spring Rolls", "Crispy rolls stuffed with vegetables", 199, True, 10),
            (categories[0].id, "Fish Amritsari", "Punjabi-style battered fish fry", 349, False, 15),
            (categories[0].id, "Mushroom 65", "Spicy mushroom fritters", 229, True, 12),
            # Main Course
            (categories[1].id, "Butter Chicken", "Creamy tomato-based chicken curry", 349, False, 20),
            (categories[1].id, "Paneer Butter Masala", "Rich and creamy paneer curry", 299, True, 15),
            (categories[1].id, "Dal Makhani", "Slow-cooked black lentils in cream", 249, True, 25),
            (categories[1].id, "Mutton Rogan Josh", "Kashmiri-style mutton curry", 449, False, 30),
            (categories[1].id, "Palak Paneer", "Spinach and cottage cheese curry", 269, True, 15),
            (categories[1].id, "Chicken Chettinad", "South Indian spicy chicken curry", 379, False, 25),
            # Biryanis
            (categories[2].id, "Chicken Biryani", "Hyderabadi-style dum biryani", 349, False, 30),
            (categories[2].id, "Mutton Biryani", "Aromatic mutton biryani with saffron", 449, False, 35),
            (categories[2].id, "Veg Biryani", "Mixed vegetable biryani", 249, True, 25),
            (categories[2].id, "Egg Biryani", "Flavorful egg biryani", 279, False, 25),
            # Breads
            (categories[3].id, "Butter Naan", "Soft tandoor-baked bread with butter", 59, True, 5),
            (categories[3].id, "Garlic Naan", "Naan with garlic and herbs", 69, True, 5),
            (categories[3].id, "Roti", "Whole wheat flat bread", 39, True, 5),
            (categories[3].id, "Laccha Paratha", "Layered flaky paratha", 69, True, 8),
            (categories[3].id, "Cheese Naan", "Naan stuffed with cheese", 89, True, 7),
            # Beverages
            (categories[4].id, "Masala Chai", "Traditional Indian spiced tea", 49, True, 5),
            (categories[4].id, "Fresh Lime Soda", "Refreshing lime soda (sweet/salt)", 79, True, 3),
            (categories[4].id, "Mango Lassi", "Thick mango yogurt drink", 129, True, 5),
            (categories[4].id, "Cold Coffee", "Chilled blended coffee", 149, True, 5),
            (categories[4].id, "Buttermilk", "Spiced Indian buttermilk", 59, True, 3),
        ]

        items = []
        for cat_id, name, desc, price, is_veg, prep_time in items_data:
            item = MenuItem(
                restaurant_id=restaurant.id,
                category_id=cat_id,
                name=name,
                description=desc,
                price=price,
                tax_rate=5.0,
                is_veg=is_veg,
                preparation_time=prep_time,
            )
            items.append(item)
        db.add_all(items)
        await db.flush()

        # Add variants to Biryanis (Half/Full)
        for item in items:
            if item.category_id == categories[2].id:  # Biryanis
                half = MenuVariant(
                    item_id=item.id,
                    name="Half",
                    price=item.price * 0.6,
                )
                full = MenuVariant(
                    item_id=item.id,
                    name="Full",
                    price=item.price,
                )
                db.add_all([half, full])

        # ── 7. Modifiers ──────────────────────────────────────
        modifiers_data = [
            ("Extra Cheese", 30),
            ("Extra Spicy", 0),
            ("Less Spicy", 0),
            ("No Onion", 0),
            ("Extra Gravy", 20),
            ("Jain (No Onion/Garlic)", 0),
        ]
        for name, price in modifiers_data:
            mod = Modifier(
                restaurant_id=restaurant.id,
                name=name,
                price=price,
            )
            db.add(mod)

        # ── 8. Sample Orders ──────────────────────────────────
        sample_orders = [
            ("SG-0001", OrderType.DINE_IN, OrderStatus.SERVED, 1, [
                (items[0], 2, 249),  # 2x Paneer Tikka
                (items[5], 1, 349),  # 1x Butter Chicken
                (items[15], 3, 59),  # 3x Butter Naan
            ]),
            ("SG-0002", OrderType.DINE_IN, OrderStatus.PREPARING, 3, [
                (items[1], 1, 299),   # 1x Chicken Tikka
                (items[11], 1, 349),  # 1x Chicken Biryani
                (items[20], 2, 49),   # 2x Masala Chai
            ]),
            ("SG-0003", OrderType.TAKEAWAY, OrderStatus.READY, None, [
                (items[6], 1, 299),   # 1x Paneer Butter Masala
                (items[13], 2, 249),  # 2x Veg Biryani
                (items[16], 2, 69),   # 2x Garlic Naan
            ]),
            ("SG-0004", OrderType.DINE_IN, OrderStatus.PENDING, 5, [
                (items[7], 1, 249),   # 1x Dal Makhani
                (items[9], 1, 269),   # 1x Palak Paneer
                (items[17], 4, 39),   # 4x Roti
                (items[22], 2, 129),  # 2x Mango Lassi
            ]),
            ("SG-0005", OrderType.DELIVERY, OrderStatus.PAID, None, [
                (items[8], 1, 449),   # 1x Mutton Rogan Josh
                (items[12], 1, 449),  # 1x Mutton Biryani
            ]),
        ]

        for order_num, o_type, o_status, table_num, order_items in sample_orders:
            table_id = None
            if table_num:
                table_id = tables[table_num - 1].id
                if o_status not in (OrderStatus.PAID, OrderStatus.CANCELLED, OrderStatus.SERVED):
                    tables[table_num - 1].status = TableStatus.OCCUPIED

            subtotal = sum(price * qty for _, qty, price in order_items)
            tax = subtotal * 0.05
            total = subtotal + tax

            order = Order(
                restaurant_id=restaurant.id,
                branch_id=branch.id,
                table_id=table_id,
                order_number=order_num,
                order_type=o_type,
                status=o_status,
                subtotal=subtotal,
                tax_amount=round(tax, 2),
                total=round(total, 2),
                created_by=cashier.id,
            )
            db.add(order)
            await db.flush()

            for menu_item, qty, price in order_items:
                item_tax = price * qty * 0.05
                oi = OrderItem(
                    order_id=order.id,
                    menu_item_id=menu_item.id,
                    item_name=menu_item.name,
                    quantity=qty,
                    unit_price=price,
                    tax_rate=5.0,
                    tax_amount=round(item_tax, 2),
                    total_price=round(price * qty + item_tax, 2),
                    status=OrderItemStatus.PENDING if o_status == OrderStatus.PENDING
                    else OrderItemStatus.PREPARING if o_status == OrderStatus.PREPARING
                    else OrderItemStatus.READY if o_status == OrderStatus.READY
                    else OrderItemStatus.SERVED,
                )
                db.add(oi)

        await db.commit()

    print("[SUCCESS] Seed data created successfully!")
    print("")
    print("[INFO] Login Credentials:")
    print("=" * 50)
    print(f"  Owner:   owner@spicegarden.com   / owner123")
    print(f"  Manager: manager@spicegarden.com / manager123")
    print(f"  Cashier: cashier@spicegarden.com / cashier123")
    print(f"  Waiter:  waiter@spicegarden.com  / waiter123")
    print(f"  Chef:    chef@spicegarden.com    / chef123")
    print("=" * 50)
    print(f"  Restaurant: Spice Garden (Indiranagar, Bangalore)")
    print(f"  Tables: 10 (6 Indoor + 4 Outdoor)")
    print(f"  Menu: 25 items across 5 categories")
    print(f"  Sample Orders: 5")


if __name__ == "__main__":
    asyncio.run(seed())
