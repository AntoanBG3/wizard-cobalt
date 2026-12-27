import {
    Agent, EnvHttpProxyAgent, getGlobalDispatcher, install, interceptors, setGlobalDispatcher,
} from "undici";
import { env } from "../config.js";

// undici 8 would use HTTP/2 wherever it can. The services have only been tested over HTTP/1.1.
const options = { allowH2: false };

// node's own fetch() can't use freebind's dispatchers, because its undici is older than ours
if (env.freebindCIDR) install();

// freebind passes `connect` to its sockets
export const freebindOptions = { ...options, connect: options, strict: false };

export const createAgent = () => new Agent(options);

// also used by node's own fetch()
export const setGlobalProxy = (httpProxy) => {
    setGlobalDispatcher(new EnvHttpProxyAgent({ ...options, httpProxy }));
}

// request() doesn't follow redirects by itself, unlike fetch()
export const followRedirects = (dispatcher, maxRedirections) => {
    return (dispatcher ?? getGlobalDispatcher())
        .compose(interceptors.redirect({ maxRedirections }));
}
