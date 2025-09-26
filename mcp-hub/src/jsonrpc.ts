export type RpcRequest = { 
  jsonrpc: "2.0"; 
  id: string | number; 
  method: string; 
  params?: any 
};

export type RpcResponse = { 
  jsonrpc: "2.0"; 
  id: string | number; 
  result?: any; 
  error?: { code: number; message: string; data?: any } 
};

export function isResponse(msg: any): msg is RpcResponse {
  return msg && msg.jsonrpc === "2.0" && "id" in msg && (("result" in msg) || ("error" in msg));
}
