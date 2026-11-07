package catalog;

import java.lang.reflect.InvocationHandler;
import java.lang.reflect.Proxy;
import java.util.List;

/**
 * JDK dynamic proxy: one InvocationHandler proxies any interface at runtime. This is how Spring
 * AOP (@Transactional), Mockito and Retrofit wrap your interfaces.
 */
public final class Timing {
    private Timing() {}

    @SuppressWarnings("unchecked")
    public static <T> T logged(Class<T> type, T target, List<String> log) {
        InvocationHandler handler = (proxy, method, args) -> {
            log.add("call " + method.getName());
            return method.invoke(target, args);
        };
        return (T) Proxy.newProxyInstance(type.getClassLoader(), new Class<?>[] {type}, handler);
    }
}
