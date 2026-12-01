# Customer migration fixture

Generated application code and three synthetic source records. No private application code, personal data or production credentials.

The source page publishes the fixture data for comparison. The OCI application adds a server session and authenticated API, stores its imported records in `/data/records.json`, and runs as UID65532 with a read-only root filesystem.

Required private runtime variables: DEMO_EMAIL, DEMO_PASSWORD, SESSION_SECRET. They are never baked into the image. Source records are deliberately excluded from the image and transferred using the customer files API.

The image is built in this customer's own GitHub Actions workflow. The hosting journey uses only the public hosting website and a scoped customer grant, not SSH or hosting administration keys. This verifies a fresh request with the existing account; it does not claim another identity was registered.
