package recordcompactnormalise;

record Email(String value) {
    Email {
        value = value.trim().toLowerCase();
        if (!value.contains("@")) throw new IllegalArgumentException("bad email");
    }
}

public class Main {
    public static void main(String[] args) {
        System.out.println(new Email("  Ana@Example.COM ").value());
        System.out.println(new Email("a@x.io").equals(new Email("A@X.IO")));
    }
}
