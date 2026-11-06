package shop;

public class SmtpMailer {
    public void send(String to, String text) {
        System.out.println(to + ": " + text);
    }
}
