# Admin Panel Improvements

## ✨ New Features

### 1. **ImgBB Image Upload**
- Upload images directly from your computer
- Automatic upload to ImgBB
- Support for main image and additional images
- Fallback to URL input if needed

### 2. **Better Variants Input**
- Visual interface for adding variants
- Add/remove variant types (Color, Size, etc.)
- Add/remove values for each variant
- Automatically stores as arrays

### 3. **Multiple Images Support**
- Upload multiple additional images
- Visual preview with remove option
- Stored in `moreImages` field

## 🔧 Setup

### Cloudflare R2 image storage (used when set up)

Uploads go to a Cloudflare R2 bucket when these variables are set; otherwise they fall back to ImgBB.
Removing an image in the form, saving a product without an image, or deleting a product also deletes
the image from R2. Old ImgBB/Imgur images keep working and are never deleted.

1. Cloudflare dashboard → **R2 Object Storage** → turn it on (needs a card; the free tier covers 10 GB).
2. **Create bucket**, e.g. `fashion-pallets-images`.
3. Bucket → **Settings** → **Public access**: turn on the **r2.dev subdomain** (or connect a custom domain). Copy that URL.
4. R2 → **Manage API tokens** → **Create API token** with **Object Read & Write** on that bucket. Copy the Access Key ID and Secret Access Key.
5. Copy your **Account ID** from the R2 overview page.
6. Add to `.env.local` and to Vercel → Settings → Environment Variables:
   ```env
   R2_ACCOUNT_ID=...
   R2_ACCESS_KEY_ID=...
   R2_SECRET_ACCESS_KEY=...
   R2_BUCKET_NAME=fashion-pallets-images
   R2_PUBLIC_URL=https://pub-xxxx.r2.dev
   ```
7. Redeploy on Vercel so the new variables are used.

### ImgBB API Key

1. **Get your API key:**
   - Go to https://api.imgbb.com/
   - Sign up or login
   - Get your API key from the dashboard

2. **Add to `.env`:**
   ```env
   IMGBB_API_KEY=your_imgbb_api_key_here
   ```

3. **Restart your dev server**

## 📝 Usage

### Image Upload
1. Click "Upload Image" button
2. Select image from your computer
3. Image automatically uploads to ImgBB
4. URL is automatically filled in

### Variants
1. Click "+ Add Variant"
2. Enter variant name (e.g., "Color", "Size")
3. Click "+ Add Value" to add options
4. Variants are stored as:
   ```json
   {
     "Color": ["Black", "Red", "Blue"],
     "Size": ["S", "M", "L"]
   }
   ```

### Multiple Images
1. Click "+ Add Image" for additional images
2. Upload multiple images
3. Remove any image by hovering and clicking ✕

## 🎨 UI Improvements

- Better form layout
- Visual image previews
- Drag-and-drop style interface
- Real-time validation
- Better error messages
