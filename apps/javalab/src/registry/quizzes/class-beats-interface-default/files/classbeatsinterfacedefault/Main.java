package classbeatsinterfacedefault;

interface Greeter { default String hello() { return "interface"; } }

class Base { public String hello() { return "class"; } }

class Impl extends Base implements Greeter {}

public class Main {
    public static void main(String[] args) {
        Greeter g = new Impl();
        System.out.println(g.hello());
    }
}
