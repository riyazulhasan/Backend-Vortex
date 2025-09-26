# CORS Error Solution

## 🚨 **Problem Identified**

You're getting a CORS error when trying to access `http://192.168.1.60:3009/login` because **the auth service is not running on port 3009**.

## 🔍 **Root Cause**

The CORS error is actually a "connection refused" error because:
1. **Auth service is not running** on port 3009
2. **No process is listening** on that port
3. **Frontend cannot connect** to the backend

## ✅ **Solution**

### **Step 1: Start the Auth Service**

Run the auth service startup script:

```bash
cd Backend-Vortex
./start-auth-service.sh
```

### **Step 2: Alternative Manual Start**

If the script doesn't work, try manually:

```bash
cd Backend-Vortex/auth-service

# Install dependencies if needed
npm install

# Build the service
npx tsc

# Start the service
npx tsx src/index.ts
```

### **Step 3: Verify Service is Running**

Test the auth service:

```bash
# Test health endpoint
curl http://localhost:3009/health

# Test from your IP
curl http://192.168.1.60:3009/health
```

## 🔧 **CORS Configuration**

The auth service has been updated with comprehensive CORS configuration:

### **✅ Allowed Origins**
- `http://localhost:3000`
- `http://localhost:3004`
- `http://192.168.1.60:3000`
- `http://192.168.1.60:3004` ← **Your frontend**
- `http://192.168.1.60:3009`
- `http://127.0.0.1:3004`
- `http://127.0.0.1:3009`

### **✅ Allowed Headers**
- `Content-Type`
- `Authorization`
- `X-Requested-With`
- `Accept`
- `Origin`
- `Cache-Control`
- `Pragma`
- `User-Agent`
- `Referer`

### **✅ Allowed Methods**
- `GET`, `POST`, `PUT`, `DELETE`, `OPTIONS`, `PATCH`

## 🧪 **Testing CORS**

Once the auth service is running, test CORS:

```bash
# Test preflight request
curl -X OPTIONS \
  -H "Origin: http://192.168.1.60:3004" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: Content-Type" \
  http://192.168.1.60:3009/login

# Test actual login request
curl -X POST \
  -H "Content-Type: application/json" \
  -H "Origin: http://192.168.1.60:3004" \
  -d '{"email":"test@example.com","password":"test123"}' \
  http://192.168.1.60:3009/login
```

## 🚀 **Quick Fix Commands**

### **Start All Services**
```bash
cd Backend-Vortex
./start-all-services.sh
```

### **Start Just Auth Service**
```bash
cd Backend-Vortex
./start-auth-service.sh
```

### **Check Running Services**
```bash
ss -tlnp | grep -E ':(3000|3001|3002|3003|3004|3005|3006|3007|3008|3009|3010|3011|8080|8081|8090)'
```

## 🔍 **Troubleshooting**

### **If Auth Service Still Won't Start:**

1. **Check for port conflicts:**
   ```bash
   lsof -i :3009
   ```

2. **Check for permission issues:**
   ```bash
   ls -la auth-service/
   ```

3. **Check for missing dependencies:**
   ```bash
   cd auth-service && npm install
   ```

4. **Check for TypeScript compilation errors:**
   ```bash
   cd auth-service && npx tsc --noEmit
   ```

### **If CORS Still Fails After Service Starts:**

1. **Check browser console** for detailed CORS error messages
2. **Verify origin** matches exactly: `http://192.168.1.60:3004`
3. **Check network tab** for preflight OPTIONS request
4. **Verify headers** are being sent correctly

## 📊 **Expected Results**

After starting the auth service, you should see:

```bash
✅ Auth service is running on http://localhost:3009
✅ Health endpoint accessible
✅ CORS preflight requests working
✅ Login endpoint accessible
```

## 🎯 **Summary**

The CORS error is caused by the auth service not running. Once you start the auth service on port 3009, the CORS configuration will work correctly and your frontend will be able to connect to the backend.

**Next Steps:**
1. Run `./start-auth-service.sh`
2. Verify the service is running
3. Test the login functionality
4. The CORS error should be resolved
