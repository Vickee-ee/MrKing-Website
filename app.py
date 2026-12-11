from flask import Flask, request, jsonify, send_from_directory, session, redirect, url_for, render_template_string
from werkzeug.utils import secure_filename
import os
from werkzeug.security import check_password_hash, generate_password_hash
import sqlite3
import time
import json
import re
app = Flask(__name__)


BASE_DIR = os.path.dirname(os.path.abspath(__file__))
UPLOAD_FOLDER = os.path.join(BASE_DIR, "uploads")
app.config["UPLOAD_FOLDER"] = UPLOAD_FOLDER
os.makedirs(UPLOAD_FOLDER, exist_ok=True)


app.secret_key = os.environ.get("MRKING_SECRET_KEY") or os.urandom(32)
ADMIN_PASSWORD_HASH =  "scrypt:32768:8:1$LPSSvCCjHlALzrtd$7c4d7d630a86c400571957cdefd87d63e891138688728930a39634fea383db11cb81f29adc1070565fd867127befd3aaa46e87b44be1f54c65aefc4324cdb2e8"

DATABASE = os.path.join(BASE_DIR, "mrking.db")
INVENTORY_UNSPECIFIED_SIZE = "Unspecified size"
DEFAULT_PRICE_TAG_SETTINGS = {
    "brand_line": "Comfort made for everyday",
    "manufacturer": "Mr King Mattresses",
    "contact": "",
    "footer_note": "Made for better rest.",
    "price_label": "MRP (inclusive of all taxes)",
    "accent_color": "#0A3054",
    "show_sku": True,
    "show_dimensions": True,
    "show_type": True,
    "show_firmness": True,
    "show_warranty": True,
    "show_manufacture_date": True,
}

MAX_LOGIN_ATTEMPTS = 5
LOCKOUT_SECONDS = 3 * 60

login_attempts = {}



def init_db():
    connection = sqlite3.connect(DATABASE)

    connection.execute("""
        CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            size TEXT,
            thickness TEXT,
            wholesale_price REAL,
            description TEXT,
            image_filename TEXT,
            is_published INTEGER DEFAULT 0,
            mattress_type TEXT DEFAULT '',
            softness TEXT DEFAULT ''
        )
    """)

    # Add retail_price if it does not already exist
    columns = connection.execute(
        "PRAGMA table_info(products)"
    ).fetchall()

    column_names = [column[1] for column in columns]

    if "retail_price" not in column_names:
        connection.execute("""
            ALTER TABLE products
            ADD COLUMN retail_price REAL DEFAULT 0
        """)
    if "mattress_type" not in column_names:
        connection.execute("ALTER TABLE products ADD COLUMN mattress_type TEXT DEFAULT ''")
    if "softness" not in column_names:
        connection.execute("ALTER TABLE products ADD COLUMN softness TEXT DEFAULT ''")
    product_detail_columns = {
        "sku": "TEXT DEFAULT ''",
        "subtitle": "TEXT DEFAULT ''",
        "warranty": "TEXT DEFAULT ''",
        "delivery_info": "TEXT DEFAULT ''",
        "highlights": "TEXT DEFAULT ''",
        "feature_list": "TEXT DEFAULT ''",
        "available_sizes": "TEXT DEFAULT ''",
        "available_thicknesses": "TEXT DEFAULT ''",
        "available_colors": "TEXT DEFAULT ''",
        "offer_note": "TEXT DEFAULT ''",
        "compare_at_price": "REAL DEFAULT 0",
        "gallery_images": "TEXT DEFAULT '[]'",
    }
    for column_name, column_type in product_detail_columns.items():
        if column_name not in column_names:
            connection.execute(
                f"ALTER TABLE products ADD COLUMN {column_name} {column_type}"
            )
    connection.execute("""
    CREATE TABLE IF NOT EXISTS enquiries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        business TEXT NOT NULL,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        email TEXT,
        quantity INTEGER,
        message TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
        """)
    connection.execute("""
        CREATE TABLE IF NOT EXISTS product_reviews (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            product_id INTEGER NOT NULL,
            customer_name TEXT NOT NULL,
            rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
            review_text TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            is_published INTEGER NOT NULL DEFAULT 0,
            FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
        )
    """)
    connection.execute("""
        CREATE TABLE IF NOT EXISTS inventory_stock (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            sku TEXT NOT NULL,
            size TEXT NOT NULL,
            quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE (sku, size)
        )
    """)
    connection.execute("""
        CREATE TABLE IF NOT EXISTS stock_movements (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            sku TEXT NOT NULL,
            size TEXT NOT NULL,
            previous_quantity INTEGER NOT NULL,
            new_quantity INTEGER NOT NULL,
            changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    connection.execute("""
        CREATE TABLE IF NOT EXISTS app_settings (
            setting_key TEXT PRIMARY KEY,
            setting_value TEXT NOT NULL
        )
    """)
    connection.execute("""
        CREATE TABLE IF NOT EXISTS customers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE COLLATE NOCASE,
            password_hash TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    connection.execute("""
        CREATE TABLE IF NOT EXISTS about_sections (
            section_key TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            body TEXT NOT NULL DEFAULT '',
            extra_text TEXT NOT NULL DEFAULT '',
            highlights TEXT NOT NULL DEFAULT '',
            image_filename TEXT NOT NULL DEFAULT '',
            image_alt TEXT NOT NULL DEFAULT ''
        )
    """)
    about_defaults = [
        ("welcome", "Welcome to Mr King", "At Mr King, we believe quality sleep is the foundation of a better day. We bring together thoughtfully designed mattresses made for everyday comfort, dependable support, and lasting value.", "From choosing the right feel to welcoming your mattress home, we want every step to feel simple and reassuring.", "", "images/Mrking Hero img.png", "Mr King comfort collection"),
        ("vision", "Our Vision & Mission", "Our vision is to become a trusted name in sleep and comfort by offering dependable mattresses and a thoughtful customer experience.", "Our mission is to make quality sleep more accessible through carefully selected materials, reliable service, and products shaped around customer needs.", "", "images/single-mattress.png", "A comfortable Mr King mattress"),
        ("why", "Why Choose Mr King?", "We focus on the details that make a difference: comfortable support, quality materials, and clear help from selection through delivery.", "Customer satisfaction is at the heart of everything we do. Thank you for choosing Mr King; we look forward to helping you rest more comfortably.", "Comfort-led design\nThoughtful materials\nReliable customer support\nHelpful delivery service", "images/double-mattress.png", "A mattress made for shared comfort"),
        ("sleep_banner", "Find Your Perfect Way to Sleep", "", "sparkle", "", "", ""),
        ("login_mascot", "Welcome back to Mr King", "A friendly team is here to help you build a more comfortable online experience.", "", "", "admin-login-mascot.png", "The Mr King team welcoming you"),
    ]
    connection.executemany(
        """INSERT OR IGNORE INTO about_sections
           (section_key, title, body, extra_text, highlights, image_filename, image_alt)
           VALUES (?, ?, ?, ?, ?, ?, ?)""",
        about_defaults
    )
    review_columns = {
        column[1] for column in connection.execute("PRAGMA table_info(product_reviews)").fetchall()
    }
    if "is_published" not in review_columns:
        connection.execute(
            "ALTER TABLE product_reviews ADD COLUMN is_published INTEGER NOT NULL DEFAULT 0"
        )
    connection.commit()
    connection.close()

@app.route("/uploads/<filename>")
def uploaded_file(filename):
    return send_from_directory(app.config["UPLOAD_FOLDER"], filename)

@app.route("/index.html")
def Home_page():
    return send_from_directory(BASE_DIR, "index.html")


@app.route("/mattress.html")
def product_page():
    return send_from_directory(BASE_DIR, "mattress.html")


@app.route("/product/<int:product_id>")
def mattress_detail_page(product_id):
    return send_from_directory(BASE_DIR, "product.html")


@app.route("/about.html")
def about_page():
    return send_from_directory(BASE_DIR, "about.html")


@app.route("/enquiry.html", methods=["GET", "POST"])
def enquiry_page():

    if request.method == "POST":
        business = request.form.get("business", "").strip()
        name = request.form.get("name", "").strip()
        phone = request.form.get("phone", "").strip()
        email = request.form.get("email", "").strip()
        message = request.form.get("message", "").strip()
        quantity = request.form.get("quantity", "").strip()

        if not business or not name or not phone or not message:
            return "Please fill in all required fields.", 400

        try:
            quantity = int(quantity) if quantity else None

            if quantity is not None and quantity < 1:
                return "Quantity must be at least 1.", 400

        except ValueError:
            return "Invalid quantity.", 400

        connection = sqlite3.connect(DATABASE)

        connection.execute("""
            INSERT INTO enquiries (
                business, name, phone, email, quantity, message
            )
            VALUES (?, ?, ?, ?, ?, ?)
        """, (
            business, name, phone, email, quantity, message
        ))

        connection.commit()
        connection.close()

        return """
            <script>
                alert("Your enquiry has been submitted successfully!");
                window.location.href = "/enquiry.html";
            </script>
        """

    return send_from_directory(BASE_DIR, "enquiry.html")


@app.route("/reach us.html")
def reach_us_page():
    return send_from_directory(BASE_DIR, "reach us.html")


@app.route("/cart")
def cart_page():
    return send_from_directory(BASE_DIR, "cart.html")


@app.route("/account")
def account_page():
    return send_from_directory(BASE_DIR, "account.html")


@app.route("/account/register", methods=["POST"])
def account_register():
    name = request.form.get("name", "").strip()
    email = request.form.get("email", "").strip().lower()
    password = request.form.get("password", "")
    valid_email = re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email)
    if len(name) < 2 or len(name) > 80 or not valid_email or len(email) > 254 or not 8 <= len(password) <= 128:
        return redirect(url_for("account_page", mode="register", error="details"))
    connection = sqlite3.connect(DATABASE)
    try:
        cursor = connection.execute(
            "INSERT INTO customers (name, email, password_hash) VALUES (?, ?, ?)",
            (name, email, generate_password_hash(password))
        )
        connection.commit()
        session.pop("admin_logged_in", None)
        session["customer_id"] = cursor.lastrowid
        session["customer_name"] = name
        return redirect(url_for("cart_page"))
    except sqlite3.IntegrityError:
        return redirect(url_for("account_page", mode="register", error="exists"))
    finally:
        connection.close()


@app.route("/account/login", methods=["POST"])
def account_login():
    client_ip = "customer:" + (request.remote_addr or "unknown")
    now = time.time()
    attempt = login_attempts.get(client_ip, {"count": 0, "locked_until": 0})
    if now < attempt["locked_until"]:
        return redirect(url_for("account_page", error="locked"))
    email = request.form.get("email", "").strip().lower()
    password = request.form.get("password", "")
    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row
    customer = connection.execute(
        "SELECT id, name, password_hash FROM customers WHERE email = ?", (email,)
    ).fetchone()
    connection.close()
    if not customer or not check_password_hash(customer["password_hash"], password):
        attempt["count"] += 1
        if attempt["count"] >= MAX_LOGIN_ATTEMPTS:
            attempt["count"] = 0
            attempt["locked_until"] = now + LOCKOUT_SECONDS
        login_attempts[client_ip] = attempt
        return redirect(url_for("account_page", error="login"))
    login_attempts.pop(client_ip, None)
    session.pop("admin_logged_in", None)
    session["customer_id"] = customer["id"]
    session["customer_name"] = customer["name"]
    return redirect(url_for("cart_page"))


@app.route("/account/logout", methods=["POST"])
def account_logout():
    session.pop("customer_id", None)
    session.pop("customer_name", None)
    return redirect(url_for("account_page"))


@app.route("/api/account/status")
def account_status():
    return jsonify({"logged_in": bool(session.get("customer_id")), "name": session.get("customer_name", "")})


@app.route("/api/about")
def get_about_content():
    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row
    sections = connection.execute(
        "SELECT section_key, title, body, extra_text, highlights, image_filename, image_alt FROM about_sections"
    ).fetchall()
    connection.close()
    return jsonify({section["section_key"]: dict(section) for section in sections})


@app.route("/api/admin/about/<section_key>", methods=["POST"])
def update_about_content(section_key):
    if not session.get("admin_logged_in"):
        return jsonify({"error": "Login required"}), 401
    allowed_sections = {"welcome", "vision", "why", "sleep_banner", "login_mascot"}
    if section_key not in allowed_sections:
        return jsonify({"error": "About section not found."}), 404
    if request.content_length and request.content_length > 12 * 1024 * 1024:
        return jsonify({"error": "Please use an image smaller than 12 MB."}), 413

    data = request.form
    title = data.get("title", "").strip()
    body = data.get("body", "").strip()
    extra_text = data.get("extra_text", "").strip()
    highlights = data.get("highlights", "").strip()
    image_alt = data.get("image_alt", "").strip()
    if not title or len(title) > 140 or len(body) > 6000 or len(extra_text) > 6000 or len(highlights) > 2500 or len(image_alt) > 250:
        return jsonify({"error": "Check the title, text, and image description lengths."}), 400

    connection = sqlite3.connect(DATABASE)
    existing = connection.execute(
        "SELECT image_filename FROM about_sections WHERE section_key = ?", (section_key,)
    ).fetchone()
    if existing is None:
        connection.close()
        return jsonify({"error": "About section not found."}), 404
    image_filename = existing[0]
    if data.get("remove_image") == "1":
        image_filename = ""
    image = request.files.get("image")
    if image and image.filename:
        safe_name = secure_filename(image.filename)
        extension = os.path.splitext(safe_name)[1].lower()
        if not safe_name or extension not in {".png", ".jpg", ".jpeg", ".webp", ".gif"}:
            connection.close()
            return jsonify({"error": "Choose a PNG, JPG, WEBP, or GIF image."}), 400
        image_filename = f"about_{section_key}_{time.time_ns()}{extension}"
        image.save(os.path.join(app.config["UPLOAD_FOLDER"], image_filename))

    connection.execute(
        """UPDATE about_sections SET title = ?, body = ?, extra_text = ?, highlights = ?,
           image_filename = ?, image_alt = ? WHERE section_key = ?""",
        (title, body, extra_text, highlights, image_filename, image_alt, section_key)
    )
    connection.commit()
    connection.close()
    return jsonify({"message": "About page section saved.", "image_filename": image_filename})


@app.route("/Css/<filename>")
def css_file(filename):
    return send_from_directory(os.path.join(BASE_DIR, "Css"), filename)

@app.route("/images/<filename>")
def image_file(filename):
    return send_from_directory(os.path.join(BASE_DIR, "images"), filename)

@app.route("/Js/<filename>")
def js_file(filename):
    return send_from_directory(os.path.join(BASE_DIR, "Js"), filename)

@app.route("/")
def home():
    return "Mr King Website Backend is Running!"

@app.route("/api/products", methods=["POST"])
def add_product():
    if not session.get("admin_logged_in"):
        return jsonify({"error": "Login required"}), 401

    data = request.form if request.form else (
        request.get_json(silent=True) or {}
    )

    if not str(data.get("name", "")).strip():
        return jsonify({"error": "Product name is required"}), 400
    sku = str(data.get("sku", "") or "").strip()
    if not sku:
        return jsonify({"error": "SKU / Product code is required"}), 400

    mattress_type = str(data.get("mattress_type", "")).strip()
    softness = str(data.get("softness", "")).strip()
    if mattress_type not in {"Full Foam", "Coir & Foam", "Latex", "Smart Grid"}:
        return jsonify({"error": "Select a valid mattress type"}), 400
    if softness not in {"Firm", "Medium", "Soft", "Extra Soft"}:
        return jsonify({"error": "Select a valid softness level"}), 400

    try:
        retail_price = float(data.get("retail_price", 0))
        wholesale_price = float(data.get("wholesale_price", 0))
        compare_at_price = float(data.get("compare_at_price", 0) or 0)

        if retail_price < 0 or wholesale_price < 0 or compare_at_price < 0:
            return jsonify({"error": "Prices cannot be negative"}), 400

    except (ValueError, TypeError):
        return jsonify({"error": "Invalid product price"}), 400

    image = request.files.get("image")
    image_filename = None

    if image and image.filename:
        image_filename = secure_filename(image.filename)

        if not image_filename:
            return jsonify({"error": "Invalid image filename"}), 400

        image.save(
            os.path.join(app.config["UPLOAD_FOLDER"], image_filename)
        )

    gallery_filenames = []
    for gallery_image in request.files.getlist("gallery_images"):
        if not gallery_image or not gallery_image.filename:
            continue
        gallery_filename = secure_filename(gallery_image.filename)
        if not gallery_filename:
            return jsonify({"error": "Invalid gallery image filename"}), 400
        gallery_image.save(os.path.join(app.config["UPLOAD_FOLDER"], gallery_filename))
        gallery_filenames.append(gallery_filename)

    connection = sqlite3.connect(DATABASE)

    connection.execute(
        """
        INSERT INTO products (
            name, sku, size, thickness, wholesale_price,
            retail_price, description, image_filename, is_published,
            mattress_type, softness, subtitle, warranty, delivery_info,
            highlights, feature_list, available_sizes, available_thicknesses,
            available_colors, offer_note, compare_at_price, gallery_images
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            data.get("name").strip(),
            sku,
            data.get("size", ""),
            data.get("thickness", ""),
            wholesale_price,
            retail_price,
            data.get("description", ""),
            image_filename,
            data.get("is_published", 0),
            mattress_type,
            softness,
            data.get("subtitle", "").strip(),
            data.get("warranty", "").strip(),
            data.get("delivery_info", "").strip(),
            data.get("highlights", "").strip(),
            data.get("feature_list", "").strip(),
            data.get("available_sizes", "").strip(),
            data.get("available_thicknesses", "").strip(),
            data.get("available_colors", "").strip(),
            data.get("offer_note", "").strip(),
            compare_at_price,
            json.dumps(gallery_filenames)
        )
    )

    connection.commit()
    connection.close()

    return jsonify({"message": "Product saved successfully"})


@app.route("/api/admin/price-tag-settings", methods=["GET", "POST"])
def admin_price_tag_settings():
    if not session.get("admin_logged_in"):
        return jsonify({"error": "Login required"}), 401

    connection = sqlite3.connect(DATABASE)
    connection.execute("""
        CREATE TABLE IF NOT EXISTS app_settings (
            setting_key TEXT PRIMARY KEY,
            setting_value TEXT NOT NULL
        )
    """)
    if request.method == "GET":
        row = connection.execute(
            "SELECT setting_value FROM app_settings WHERE setting_key = ?",
            ("price_tag",)
        ).fetchone()
        connection.close()
        try:
            saved = json.loads(row[0]) if row else {}
        except (TypeError, json.JSONDecodeError):
            saved = {}
        return jsonify({**DEFAULT_PRICE_TAG_SETTINGS, **saved})

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        connection.close()
        return jsonify({"error": "Price tag settings must be sent as JSON"}), 400

    settings = dict(DEFAULT_PRICE_TAG_SETTINGS)
    for key in ("brand_line", "manufacturer", "contact", "footer_note", "price_label"):
        value = str(data.get(key, settings[key]) or "").strip()
        if len(value) > 140:
            connection.close()
            return jsonify({"error": f"{key.replace('_', ' ').title()} must be 140 characters or fewer"}), 400
        settings[key] = value

    accent_color = str(data.get("accent_color", settings["accent_color"]) or "").strip()
    if not re.fullmatch(r"#[0-9a-fA-F]{6}", accent_color):
        connection.close()
        return jsonify({"error": "Choose a valid six-digit accent color"}), 400
    settings["accent_color"] = accent_color.upper()

    for key in ("show_sku", "show_dimensions", "show_type", "show_firmness", "show_warranty", "show_manufacture_date"):
        settings[key] = data.get(key) is True

    connection.execute(
        "INSERT INTO app_settings (setting_key, setting_value) VALUES (?, ?) "
        "ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value",
        ("price_tag", json.dumps(settings))
    )
    connection.commit()
    connection.close()
    return jsonify({"message": "Price tag settings saved.", "settings": settings})


@app.route("/api/products", methods=["GET"])
def get_products():
    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row

    products = connection.execute(
        """
        SELECT id, name, size, thickness,
               retail_price, description, image_filename,
               mattress_type, softness, subtitle, warranty, delivery_info,
               highlights, feature_list, available_sizes, available_thicknesses,
               available_colors, offer_note, compare_at_price, gallery_images
        FROM products
        WHERE is_published = 1
        ORDER BY id DESC
        """
    ).fetchall()

    connection.close()

    return jsonify([dict(product) for product in products])


@app.route("/api/products/<int:product_id>", methods=["GET"])
def get_public_product(product_id):
    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row
    product = connection.execute(
        "SELECT * FROM products WHERE id = ? AND is_published = 1",
        (product_id,)
    ).fetchone()
    connection.close()
    if product is None:
        return jsonify({"error": "Product not found"}), 404
    result = dict(product)
    try:
        result["gallery_images"] = json.loads(result.get("gallery_images") or "[]")
    except (TypeError, json.JSONDecodeError):
        result["gallery_images"] = []
    return jsonify(result)


@app.route("/api/search")
def site_search():
    query = " ".join(request.args.get("q", "").strip().lower().split())[:100]
    if len(query) < 2:
        return jsonify({"results": []})
    terms = query.split()
    pages = [
        {"type": "page", "title": "Home", "url": "/index.html", "description": "Mr King mattresses for a more comfortable sleep.", "keywords": "home sleep comfort brand mr king quality better rest"},
        {"type": "page", "title": "Mattress collection", "url": "/mattress.html", "description": "Browse mattresses by type, feel, and price.", "keywords": "mattress collection products foam coir latex smart grid firm medium soft price size thickness"},
        {"type": "page", "title": "About Mr King", "url": "/about.html", "description": "Learn about Mr King and our comfort collection.", "keywords": "about company story quality manufacturing comfort"},
        {"type": "page", "title": "B2B Enquiry", "url": "/enquiry.html", "description": "Ask our team about wholesale and business orders.", "keywords": "business b2b wholesale bulk dealer partner enquiry quote order"},
        {"type": "page", "title": "Reach Us", "url": "/reach%20us.html", "description": "Contact the Mr King team for help and product information.", "keywords": "contact reach us help support phone email address"},
        {"type": "page", "title": "Your Cart", "url": "/cart", "description": "Review the mattresses you have added to your cart.", "keywords": "cart basket bag items quantity subtotal remove"},
        {"type": "page", "title": "Customer Account", "url": "/account", "description": "Sign in or create a customer account.", "keywords": "account login sign in register signup password customer"},
    ]
    results = []
    for page in pages:
        title = page["title"].lower()
        haystack = f"{title} {page['description']} {page['keywords']}".lower()
        score = sum(3 if term in title else 1 for term in terms if term in haystack)
        if score:
            match = {key: page[key] for key in ("type", "title", "url", "description")}
            match["score"] = score
            results.append(match)

    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row
    about_sections = connection.execute(
        "SELECT title, body, extra_text, highlights FROM about_sections"
    ).fetchall()
    connection.close()
    about_score = sum(
        1 for term in terms
        if any(term in " ".join(str(section[key] or "") for key in ("title", "body", "extra_text", "highlights")).lower() for section in about_sections)
    )
    if about_score:
        about_result = next((item for item in results if item["url"] == "/about.html"), None)
        if about_result:
            about_result["score"] += about_score
        else:
            results.append({"type": "page", "title": "About Mr King", "url": "/about.html", "description": "Learn about Mr King and our comfort collection.", "score": about_score})

    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row
    products = connection.execute(
        """SELECT id, name, description, mattress_type, softness, subtitle, feature_list, highlights
           FROM products WHERE is_published = 1"""
    ).fetchall()
    connection.close()
    for product in products:
        product_name = str(product["name"] or "").lower()
        haystack = " ".join(str(product[key] or "") for key in ("name", "description", "mattress_type", "softness", "subtitle", "feature_list", "highlights")).lower()
        score = sum(4 if term in product_name else 1 for term in terms if term in haystack)
        if score:
            results.append({
                "type": "product",
                "title": product["name"],
                "url": f"/product/{product['id']}",
                "description": product["subtitle"] or product["mattress_type"] or "View mattress details",
                "score": score,
            })
    results.sort(key=lambda item: (-item["score"], item["title"].lower()))
    return jsonify({"results": [{key: item[key] for key in ("type", "title", "url", "description")} for item in results[:12]]})


@app.route("/api/products/<int:product_id>/reviews", methods=["GET", "POST"])
def product_reviews(product_id):
    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row
    product = connection.execute(
        "SELECT id FROM products WHERE id = ? AND is_published = 1",
        (product_id,)
    ).fetchone()

    if product is None:
        connection.close()
        return jsonify({"error": "Product not found"}), 404

    if request.method == "GET":
        summary = connection.execute(
            "SELECT COUNT(*) AS count, AVG(rating) AS average FROM product_reviews WHERE product_id = ? AND is_published = 1",
            (product_id,)
        ).fetchone()
        reviews = connection.execute(
            """SELECT customer_name, rating, review_text, created_at
               FROM product_reviews WHERE product_id = ? AND is_published = 1
               ORDER BY id DESC LIMIT 30""",
            (product_id,)
        ).fetchall()
        connection.close()
        return jsonify({
            "count": summary["count"],
            "average": round(summary["average"], 1) if summary["average"] is not None else None,
            "reviews": [dict(review) for review in reviews]
        })

    data = request.get_json(silent=True) or {}
    customer_name = str(data.get("customer_name", "")).strip()
    review_text = str(data.get("review_text", "")).strip()
    try:
        rating = int(data.get("rating", 0))
    except (TypeError, ValueError):
        connection.close()
        return jsonify({"error": "Choose a star rating from 1 to 5."}), 400

    if not customer_name or len(customer_name) > 60:
        connection.close()
        return jsonify({"error": "Enter a name up to 60 characters."}), 400
    if rating < 1 or rating > 5:
        connection.close()
        return jsonify({"error": "Choose a star rating from 1 to 5."}), 400
    if len(review_text) < 8 or len(review_text) > 1200:
        connection.close()
        return jsonify({"error": "Feedback must be between 8 and 1,200 characters."}), 400

    last_review_time = float(session.get("last_review_submission", 0) or 0)
    if time.time() - last_review_time < 30:
        connection.close()
        return jsonify({"error": "Please wait a moment before sharing another review."}), 429

    cursor = connection.execute(
        """INSERT INTO product_reviews (product_id, customer_name, rating, review_text)
           VALUES (?, ?, ?, ?)""",
        (product_id, customer_name, rating, review_text)
    )
    review = connection.execute(
        """SELECT customer_name, rating, review_text, created_at
           FROM product_reviews WHERE id = ?""",
        (cursor.lastrowid,)
    ).fetchone()
    connection.commit()
    connection.close()
    session["last_review_submission"] = time.time()

    return jsonify({
        "message": "Thank you for your feedback. It will appear here after our team approves it.",
        "review": dict(review)
    }), 201




@app.route("/api/admin/products", methods=["GET"])
def get_admin_products():
    if not session.get("admin_logged_in"):
        return jsonify({"error": "Login required"}), 401

    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row

    products = connection.execute(
        "SELECT * FROM products ORDER BY id DESC"
    ).fetchall()

    connection.close()

    return jsonify([dict(product) for product in products])


def inventory_sizes_for_product(product):
    sizes = []
    for value in [product["size"], *(product["available_sizes"] or "").splitlines()]:
        size = str(value or "").strip()
        if size and size not in sizes:
            sizes.append(size)
    return sizes or [INVENTORY_UNSPECIFIED_SIZE]


@app.route("/api/admin/inventory", methods=["GET"])
def get_admin_inventory():
    if not session.get("admin_logged_in"):
        return jsonify({"error": "Login required"}), 401

    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row
    product_rows = connection.execute(
        "SELECT id, name, sku, size, available_sizes FROM products ORDER BY name COLLATE NOCASE"
    ).fetchall()
    stock_rows = connection.execute(
        "SELECT sku, size, quantity, updated_at FROM inventory_stock"
    ).fetchall()
    connection.close()

    stock_by_key = {(row["sku"], row["size"]): dict(row) for row in stock_rows}
    grouped = {}
    unassigned_products = []
    for product in product_rows:
        sku = str(product["sku"] or "").strip()
        if not sku:
            unassigned_products.append({"id": product["id"], "name": product["name"]})
            continue
        group = grouped.setdefault(sku, {"sku": sku, "names": [], "size_names": []})
        if product["name"] not in group["names"]:
            group["names"].append(product["name"])
        for size in inventory_sizes_for_product(product):
            if size not in group["size_names"]:
                group["size_names"].append(size)

    for stock_sku, stock_size in stock_by_key:
        group = grouped.setdefault(
            stock_sku,
            {"sku": stock_sku, "names": ["Product no longer in catalogue"], "size_names": []}
        )
        if stock_size not in group["size_names"]:
            group["size_names"].append(stock_size)

    products = []
    for sku, group in sorted(grouped.items(), key=lambda item: item[0].casefold()):
        sizes = []
        size_names = group.pop("size_names")
        for stock_sku, stock_size in stock_by_key:
            if stock_sku == sku and stock_size not in size_names:
                size_names.append(stock_size)
        for size in size_names:
            stock = stock_by_key.get((sku, size), {})
            sizes.append({
                "size": size,
                "quantity": stock.get("quantity", 0),
                "updated_at": stock.get("updated_at")
            })
        products.append({**group, "sizes": sizes})

    return jsonify({"products": products, "unassigned_products": unassigned_products})


@app.route("/api/admin/inventory/stock", methods=["POST"])
def update_admin_inventory_stock():
    if not session.get("admin_logged_in"):
        return jsonify({"error": "Login required"}), 401

    data = request.get_json(silent=True) or {}
    sku = str(data.get("sku", "") or "").strip()
    size = str(data.get("size", "") or "").strip()
    quantity_value = data.get("quantity")
    if not sku or not size:
        return jsonify({"error": "SKU and size are required"}), 400
    try:
        quantity_text = str(quantity_value).strip()
        if isinstance(quantity_value, bool) or not re.fullmatch(r"\d+", quantity_text):
            raise ValueError
        quantity = int(quantity_text)
    except (TypeError, ValueError):
        return jsonify({"error": "Stock quantity must be a whole number of zero or more"}), 400

    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row
    product_rows = connection.execute(
        "SELECT sku, size, available_sizes FROM products"
    ).fetchall()
    matching_products = [
        product for product in product_rows
        if str(product["sku"] or "").strip() == sku
    ]
    recorded_stock_keys = {
        (row["sku"], row["size"])
        for row in connection.execute("SELECT sku, size FROM inventory_stock").fetchall()
    }
    allowed_sizes = {
        product_size
        for product in matching_products
        for product_size in inventory_sizes_for_product(product)
    }
    if (sku, size) in recorded_stock_keys:
        allowed_sizes.add(size)
    if (not matching_products and (sku, size) not in recorded_stock_keys) or size not in allowed_sizes:
        connection.close()
        return jsonify({"error": "That SKU and size combination is not in the product catalogue"}), 404

    current = connection.execute(
        "SELECT quantity FROM inventory_stock WHERE sku = ? AND size = ?",
        (sku, size)
    ).fetchone()
    previous_quantity = current["quantity"] if current else 0
    if previous_quantity != quantity:
        if quantity == 0:
            connection.execute(
                "DELETE FROM inventory_stock WHERE sku = ? AND size = ?",
                (sku, size)
            )
        else:
            connection.execute(
                """INSERT INTO inventory_stock (sku, size, quantity, updated_at)
                   VALUES (?, ?, ?, CURRENT_TIMESTAMP)
                   ON CONFLICT(sku, size) DO UPDATE SET
                       quantity = excluded.quantity, updated_at = CURRENT_TIMESTAMP""",
                (sku, size, quantity)
            )
        connection.execute(
            """INSERT INTO stock_movements
               (sku, size, previous_quantity, new_quantity)
               VALUES (?, ?, ?, ?)""",
            (sku, size, previous_quantity, quantity)
        )
    connection.commit()
    connection.close()
    return jsonify({"message": "Stock updated successfully", "quantity": quantity})


@app.route("/api/admin/inventory/history", methods=["GET"])
def get_admin_inventory_history():
    if not session.get("admin_logged_in"):
        return jsonify({"error": "Login required"}), 401

    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row
    movements = connection.execute(
        """SELECT sku, size, previous_quantity, new_quantity, changed_at
           FROM stock_movements ORDER BY id DESC LIMIT 100"""
    ).fetchall()
    connection.close()
    return jsonify([dict(movement) for movement in movements])

# ADMIN: VIEW CUSTOMER ENQUIRIES

@app.route("/api/admin/enquiries", methods=["GET"])
def get_admin_enquiries():

    if not session.get("admin_logged_in"):
        return jsonify({"error": "Login required"}), 401

    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row

    enquiries = connection.execute("""
        SELECT id, business, name, phone, email,
               quantity, message, created_at
        FROM enquiries
        ORDER BY id DESC
    """).fetchall()

    connection.close()

    return jsonify([dict(enquiry) for enquiry in enquiries])


@app.route("/api/admin/reviews", methods=["GET"])
def get_admin_reviews():
    if not session.get("admin_logged_in"):
        return jsonify({"error": "Login required"}), 401

    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row
    reviews = connection.execute("""
        SELECT r.id, r.product_id, r.customer_name, r.rating, r.review_text,
               r.created_at, r.is_published, p.name AS product_name
        FROM product_reviews AS r
        JOIN products AS p ON p.id = r.product_id
        ORDER BY r.id DESC
    """).fetchall()
    connection.close()
    return jsonify([dict(review) for review in reviews])


@app.route("/api/admin/reviews/bulk-delete", methods=["POST"])
def bulk_delete_admin_reviews():
    if not session.get("admin_logged_in"):
        return jsonify({"error": "Login required"}), 401

    data = request.get_json(silent=True) or {}
    raw_ids = data.get("review_ids")
    if not isinstance(raw_ids, list) or not raw_ids:
        return jsonify({"error": "Select at least one review to delete."}), 400

    try:
        review_ids = sorted({int(review_id) for review_id in raw_ids if int(review_id) > 0})
    except (TypeError, ValueError):
        return jsonify({"error": "The selected review list is invalid."}), 400
    if not review_ids:
        return jsonify({"error": "Select at least one valid review."}), 400

    placeholders = ",".join("?" for _ in review_ids)
    connection = sqlite3.connect(DATABASE)
    cursor = connection.execute(
        f"DELETE FROM product_reviews WHERE id IN ({placeholders})",
        review_ids
    )
    deleted_count = cursor.rowcount
    connection.commit()
    connection.close()
    return jsonify({"message": f"Deleted {deleted_count} review(s).", "deleted_count": deleted_count})


@app.route("/api/admin/reviews/<int:review_id>/publication", methods=["POST"])
def set_review_publication(review_id):
    if not session.get("admin_logged_in"):
        return jsonify({"error": "Login required"}), 401

    data = request.get_json(silent=True) or {}
    publication_state = data.get("is_published")
    if publication_state not in (0, 1, False, True):
        return jsonify({"error": "Choose Published or Draft."}), 400

    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row
    review = connection.execute(
        "SELECT id FROM product_reviews WHERE id = ?", (review_id,)
    ).fetchone()
    if review is None:
        connection.close()
        return jsonify({"error": "Review not found."}), 404

    connection.execute(
        "UPDATE product_reviews SET is_published = ? WHERE id = ?",
        (int(publication_state), review_id)
    )
    connection.commit()
    connection.close()
    return jsonify({"message": "Review publication status updated."})



@app.route("/api/admin/products/<int:product_id>", methods=["DELETE"])
def delete_admin_product(product_id):
    if not session.get("admin_logged_in"):
        return jsonify({"error": "Login required"}), 401

    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row
    product = connection.execute(
        "SELECT id FROM products WHERE id = ?",
        (product_id,)
    ).fetchone()

    if product is None:
        connection.close()
        return jsonify({"error": "Product not found"}), 404

    connection.execute(
        "DELETE FROM products WHERE id = ?",
        (product_id,)
    )
    connection.commit()
    connection.close()

    return jsonify({"message": "Product deleted successfully"})


@app.route("/api/admin/products/bulk-delete", methods=["POST"], endpoint="bulk_delete_admin_products")
def bulk_delete_admin_products():
    if not session.get("admin_logged_in"):
        return jsonify({"error": "Login required"}), 401

    data = request.get_json(silent=True) or {}
    ids = data.get("ids", [])

    if not isinstance(ids, list) or not ids:
        return jsonify({"error": "Select at least one product"}), 400

    try:
        ids = list(set(int(product_id) for product_id in ids))
    except (ValueError, TypeError):
        return jsonify({"error": "Invalid product IDs"}), 400

    connection = sqlite3.connect(DATABASE)
    placeholders = ",".join("?" for _ in ids)

    connection.execute(
        f"DELETE FROM products WHERE id IN ({placeholders})",
        ids
    )
    deleted_count = connection.execute("SELECT changes()").fetchone()[0]
    connection.commit()
    connection.close()

    return jsonify({
        "message": f"{deleted_count} product(s) deleted successfully"
    })


@app.route("/api/admin/products/bulk-publication", methods=["POST"])
def bulk_update_product_publication():
    if not session.get("admin_logged_in"):
        return jsonify({"error": "Login required"}), 401

    data = request.get_json(silent=True) or {}
    ids = data.get("ids", [])
    published_value = data.get("is_published")

    if not isinstance(ids, list) or not ids:
        return jsonify({"error": "Select at least one product"}), 400

    try:
        ids = list(set(int(product_id) for product_id in ids))
    except (ValueError, TypeError):
        return jsonify({"error": "Invalid product IDs"}), 400

    if published_value not in (0, 1, False, True):
        return jsonify({"error": "Choose Published or Draft status"}), 400

    is_published = int(published_value)
    connection = sqlite3.connect(DATABASE)
    placeholders = ",".join("?" for _ in ids)
    connection.execute(
        f"UPDATE products SET is_published = ? WHERE id IN ({placeholders})",
        [is_published, *ids]
    )
    updated_count = connection.execute("SELECT changes()").fetchone()[0]
    connection.commit()
    connection.close()

    status_text = "published" if is_published else "moved to draft"
    return jsonify({
        "message": f"{updated_count} product(s) {status_text} successfully.",
        "updated_count": updated_count,
        "is_published": is_published
    })


@app.route("/api/admin/products/<int:product_id>", methods=["PUT"])
def edit_admin_product(product_id):
    if not session.get("admin_logged_in"):
        return jsonify({"error": "Login required"}), 401

    data = request.form if request.form else (
        request.get_json(silent=True) or {}
    )

    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row

    product = connection.execute(
        "SELECT * FROM products WHERE id = ?",
        (product_id,)
    ).fetchone()

    if product is None:
        connection.close()
        return jsonify({"error": "Product not found"}), 404

    name = data.get("name", product["name"])
    sku = str(data.get("sku", product["sku"] or "") or "").strip()
    if not sku:
        connection.close()
        return jsonify({"error": "SKU / Product code is required"}), 400
    previous_sku = str(product["sku"] or "").strip()
    move_inventory_from_sku = None
    if previous_sku and sku != previous_sku:
        old_sku_product_count = connection.execute(
            "SELECT COUNT(*) FROM products WHERE TRIM(COALESCE(sku, '')) = ?",
            (previous_sku,)
        ).fetchone()[0]
        old_sku_stock_count = connection.execute(
            "SELECT COUNT(*) FROM inventory_stock WHERE sku = ?",
            (previous_sku,)
        ).fetchone()[0]
        if old_sku_stock_count and old_sku_product_count > 1:
            connection.close()
            return jsonify({
                "error": "This SKU is shared by multiple products and has stock recorded. Keep the SKU the same to preserve that shared inventory."
            }), 409
        if old_sku_stock_count:
            new_sku_stock_count = connection.execute(
                "SELECT COUNT(*) FROM inventory_stock WHERE sku = ?",
                (sku,)
            ).fetchone()[0]
            if new_sku_stock_count:
                connection.close()
                return jsonify({
                    "error": "The new SKU already has inventory recorded. Resolve that inventory before changing this product code."
                }), 409
            move_inventory_from_sku = previous_sku
    size = data.get("size", product["size"])
    thickness = data.get("thickness", product["thickness"])
    description = data.get("description", product["description"])
    mattress_type = data.get("mattress_type", product["mattress_type"] or "")
    softness = data.get("softness", product["softness"] or "")
    subtitle = data.get("subtitle", product["subtitle"] or "")
    warranty = data.get("warranty", product["warranty"] or "")
    delivery_info = data.get("delivery_info", product["delivery_info"] or "")
    highlights = data.get("highlights", product["highlights"] or "")
    feature_list = data.get("feature_list", product["feature_list"] or "")
    available_sizes = data.get("available_sizes", product["available_sizes"] or "")
    available_thicknesses = data.get(
        "available_thicknesses", product["available_thicknesses"] or ""
    )
    available_colors = data.get("available_colors", product["available_colors"] or "")
    offer_note = data.get("offer_note", product["offer_note"] or "")

    try:
        wholesale_price = float(
            data.get("wholesale_price", product["wholesale_price"] or 0)
        )

        retail_price = float(
            data.get("retail_price", product["retail_price"] or 0)
        )
        compare_at_price = float(
            data.get("compare_at_price", product["compare_at_price"] or 0)
        )

        if wholesale_price < 0 or retail_price < 0 or compare_at_price < 0:
            raise ValueError

    except (ValueError, TypeError):
        connection.close()
        return jsonify({"error": "Invalid product price"}), 400

    published_value = data.get(
        "is_published", product["is_published"]
    )

    if str(published_value).lower() in ("1", "true", "published"):
        is_published = 1
    elif str(published_value).lower() in ("0", "false", "draft"):
        is_published = 0
    else:
        connection.close()
        return jsonify({"error": "Invalid publication status"}), 400

    image = request.files.get("image")
    image_filename = product["image_filename"]

    if image and image.filename:
        image_filename = secure_filename(image.filename)

        if not image_filename:
            connection.close()
            return jsonify({"error": "Invalid image filename"}), 400

        image.save(
            os.path.join(app.config["UPLOAD_FOLDER"], image_filename)
        )

    try:
        gallery_images = json.loads(product["gallery_images"] or "[]")
        if not isinstance(gallery_images, list):
            gallery_images = []
    except (TypeError, json.JSONDecodeError):
        gallery_images = []
    if str(data.get("clear_gallery", "0")) == "1":
        gallery_images = []
    for gallery_image in request.files.getlist("gallery_images"):
        if not gallery_image or not gallery_image.filename:
            continue
        gallery_filename = secure_filename(gallery_image.filename)
        if not gallery_filename:
            connection.close()
            return jsonify({"error": "Invalid gallery image filename"}), 400
        gallery_image.save(os.path.join(app.config["UPLOAD_FOLDER"], gallery_filename))
        gallery_images.append(gallery_filename)

    connection.execute(
        """
        UPDATE products
        SET name = ?, sku = ?, size = ?, thickness = ?,
            wholesale_price = ?, retail_price = ?,
            description = ?, image_filename = ?, is_published = ?,
            mattress_type = ?, softness = ?, subtitle = ?, warranty = ?,
            delivery_info = ?, highlights = ?, feature_list = ?,
            available_sizes = ?, available_thicknesses = ?, available_colors = ?,
            offer_note = ?, compare_at_price = ?, gallery_images = ?
        WHERE id = ?
        """,
        (
            name, sku, size, thickness,
            wholesale_price, retail_price,
            description, image_filename,
            is_published, mattress_type, softness, subtitle, warranty,
            delivery_info, highlights, feature_list, available_sizes,
            available_thicknesses, available_colors, offer_note,
            compare_at_price, json.dumps(gallery_images), product_id
        )
    )

    if move_inventory_from_sku:
        connection.execute(
            "UPDATE inventory_stock SET sku = ? WHERE sku = ?",
            (sku, move_inventory_from_sku)
        )

    connection.commit()
    connection.close()

    return jsonify({"message": "Product updated successfully"})



@app.route("/login", methods=["GET", "POST"])
def login():
    client_ip = request.remote_addr or "unknown"
    now = time.time()

    attempt = login_attempts.get(
        client_ip,
        {"count": 0, "locked_until": 0}
    )

    error_message = ""
    lockout_seconds = 0

    if request.method == "POST":
        if now < attempt["locked_until"]:
            lockout_seconds = int(attempt["locked_until"] - now)
        else:
            password = request.form.get("password", "")

            if check_password_hash(ADMIN_PASSWORD_HASH, password):
                login_attempts.pop(client_ip, None)
                session["admin_logged_in"] = True
                return redirect(url_for("admin"))

            attempt["count"] += 1

            if attempt["count"] >= MAX_LOGIN_ATTEMPTS:
                attempt["count"] = 0
                attempt["locked_until"] = now + LOCKOUT_SECONDS
                lockout_seconds = LOCKOUT_SECONDS
            else:
                error_message = (
                    f"Incorrect password. "
                    f"{MAX_LOGIN_ATTEMPTS - attempt['count']} "
                    f"attempt(s) remaining."
                )

            login_attempts[client_ip] = attempt

    elif now < attempt["locked_until"]:
        lockout_seconds = int(attempt["locked_until"] - now)

    if lockout_seconds > 0:
        minutes = (lockout_seconds + 59) // 60
        error_message = (
            f"Too many failed attempts. Try again in "
            f"{minutes} minute(s)."
        )

    login_html = """
    <!DOCTYPE html>
    <html lang="en" class="admin-login-document">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Admin Login | Mr King</title>
        <link rel="stylesheet" href="/static/style.css">
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
    </head>
    <body class="admin-login-body">
        <main class="admin-page login-page">
            <div class="login-experience">
                <section class="login-mascot-panel" aria-labelledby="loginWelcomeTitle">
                    <p class="login-kicker">MR KING · ADMIN ACCESS</p>
                    <h1 id="loginWelcomeTitle" data-login-welcome-title>Welcome back to Mr King</h1>
                    <p class="login-welcome-copy" data-login-welcome-body>A friendly team is here to help you build a more comfortable online experience.</p>
                    <div class="login-mascot-wrap">
                        <img class="login-mascot-image" data-login-mascot src="/uploads/admin-login-mascot.png" alt="The Mr King team welcoming you">
                    </div>
                </section>

                <form class="product-form card login-form" method="POST" action="/login">
                    <h2>Admin Login</h2>
                    <label for="password">Admin Password</label>

                    <div class="password-wrapper">
                        <input id="password" name="password" type="password"
                               required autocomplete="current-password"
                               {% if lockout_seconds > 0 %}disabled{% endif %}>
                        <button type="button" id="togglePassword"
                                class="password-toggle"
                                aria-label="Show password"
                                aria-pressed="false">Show</button>
                    </div>

                    {% if error_message %}
                    <p class="login-error" role="alert">{{ error_message }}</p>
                    {% endif %}

                    <button type="submit" {% if lockout_seconds > 0 %}disabled{% endif %}>
                        Log In
                    </button>
                </form>
            </div>
        </main>

        <script>
            const passwordInput = document.getElementById("password");
            const togglePassword = document.getElementById("togglePassword");

            togglePassword.addEventListener("click", function () {
                const showPassword = passwordInput.type === "password";
                passwordInput.type = showPassword ? "text" : "password";
                togglePassword.textContent = showPassword ? "Hide" : "Show";
                togglePassword.setAttribute(
                    "aria-label",
                    showPassword ? "Hide password" : "Show password"
                );
                togglePassword.setAttribute(
                    "aria-pressed", String(showPassword)
                );
            });
        </script>
        <script src="/Js/login-branding.js" defer></script>
    </body>
    </html>
    """

    return render_template_string(
        login_html,
        error_message=error_message,
        lockout_seconds=lockout_seconds
    )


@app.route("/admin")
def admin():
    if not session.get("admin_logged_in"):
        return redirect(url_for("login"))

    return send_from_directory(BASE_DIR, "admin.html")

@app.route("/logout")
def logout():
    session.pop("admin_logged_in", None)
    return redirect(url_for("login"))


@app.route("/api/admin/products/<int:product_id>/publish", methods=["POST"])
def toggle_product_published(product_id):
    if not session.get("admin_logged_in"):
        return jsonify({"error": "Login required"}), 401

    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row

    product = connection.execute(
        "SELECT is_published FROM products WHERE id = ?",
        (product_id,)
    ).fetchone()

    if product is None:
        connection.close()
        return jsonify({"error": "Product not found"}), 404

    new_status = 0 if product["is_published"] else 1

    connection.execute(
        "UPDATE products SET is_published = ? WHERE id = ?",
        (new_status, product_id)
    )

    connection.commit()
    connection.close()

    status_text = "published" if new_status == 1 else "unpublished"

    return jsonify({
        "message": f"Product {status_text} successfully.",
        "is_published": new_status
    })



if __name__ == "__main__":
    init_db()
    app.run(host="0.0.0.0", port=5000, debug=os.environ.get("FLASK_DEBUG") == "1")
