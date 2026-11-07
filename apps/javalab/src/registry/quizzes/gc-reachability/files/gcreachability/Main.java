package gcreachability;

class Node {
    Node next;
}

public class Main {
    public static void main(String[] args) {
        Node a = new Node();
        Node b = new Node();
        Node c = new Node();
        a.next = b;
        b.next = c;
        c.next = a;
        b = null;
        c = null; // here
        System.out.println(a.next.next.next == a);
    }
}
