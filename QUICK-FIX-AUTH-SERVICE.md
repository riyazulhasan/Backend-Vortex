# Quick Fix for Auth Service CORS Error

## 🚨 **Problem**
You're getting a CORS error when trying to access `http://192.168.1.60:3009/login` because the auth service is not running on port 3009.

## ✅ **Quick Solution**

### **Step 1: Open a New Terminal**
Open a new terminal window and run these commands:

```bash
cd /home/riyazul/Desktop/projects/VORTEX/Backend-Vortex
```

### **Step 2: Start the Simple Auth Server**
```bash
/home/riyazul/.nvm/versions/node/v18.20.3/bin/node simple-auth-server.js
```

### **Step 3: Verify It's Working**
In another terminal, test the service:
```bash
curl http://localhost:3009/health
curl http://192.168.1.60:3009/health
```

### **Step 4: Test Login**
```bash
curl -X POST \
  -H "Content-Type: application/json" \
  -H "Origin: http://192.168.1.60:3004" \
  -d '{"email":"test@example.com","password":"test123"}' \
  http://192.168.1.60:3009/login
```

## 🔧 **Alternative: Use the TypeScript Auth Service**

If you prefer to use the original TypeScript auth service:

### **Step 1: Navigate to Auth Service**
```bash
cd /home/riyazul/Desktop/projects/VORTEX/Backend-Vortex/auth-service
```

### **Step 2: Install Dependencies**
```bash
/home/riyazul/.nvm/versions/node/v18.20.3/bin/npm install
```

### **Step 3: Build the Service**
```bash
/home/riyazul/.nvm/versions/node/v18.20.3/bin/npx tsc
```

### **Step 4: Start the Service**
```bash
/home/riyazul/.nvm/versions/node/v18.20.3/bin/node dist/index.js
```

## 🧪 **Testing the Fix**

Once the auth service is running, you should see:

```bash
🚀 Auth Service running on port 3009
📊 Health check: http://localhost:3009/health
🔐 Login endpoint: http://localhost:3009/login
📝 Register endpoint: http://localhost:3009/register
✅ CORS enabled for all configured origins
```

## 🔍 **Verify CORS is Working**

Test the CORS preflight request:
```bash
curl -X OPTIONS \
  -H "Origin: http://192.168.1.60:3004" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: Content-Type" \
  -v http://192.168.1.60:3009/login
```

You should see CORS headers in the response:
```
Access-Control-Allow-Origin: http://192.168.1.60:3004
Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS, PATCH
Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, Accept, Origin, Access-Control-Request-Method, Access-Control-Request-Headers, Cache-Control, Pragma, User-Agent, Referer
```

## 🎯 **Expected Results**

After starting the auth service:
- ✅ **Port 3009** will be listening
- ✅ **CORS headers** will be present
- ✅ **Login endpoint** will work
- ✅ **Your frontend** will be able to connect

## 🛑 **To Stop the Service**

Press `Ctrl+C` in the terminal where the auth service is running.

## 📊 **Check if Service is Running**

```bash
# Check if port 3009 is listening
ss -tlnp | grep :3009

# Check running Node.js processes
ps aux | grep node | grep -v grep
```

## 🎉 **Summary**

The CORS error is caused by the auth service not running. Once you start the auth service on port 3009, the CORS configuration will work correctly and your frontend will be able to connect to the backend.

**The simple auth server (`simple-auth-server.js`) is ready to use and includes:**
- ✅ Complete CORS configuration
- ✅ JWT authentication
- ✅ Login/Register endpoints
- ✅ Token verification
- ✅ All necessary headers and methods
