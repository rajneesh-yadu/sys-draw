package proxy;

/** Same interface as the real subject; controls access to it (here: creates it only when needed). */
public class Proxy implements Subject {
    private RealSubject real;

    @Override
    public String request() {
        if (real == null) real = new RealSubject();
        return real.request();
    }
}
