package ops;

import java.util.ArrayList;
import java.util.List;

public class ParkingManager {
    private final List<String> spots = new ArrayList<>();
    private final List<String> tickets = new ArrayList<>();
    private final List<String> outbox = new ArrayList<>();
    private final List<String> reportLines = new ArrayList<>();

    public void park(String plate) {
        spots.add(plate);
        tickets.add("T-" + plate);
    }

    public void unpark(String plate) {
        spots.remove(plate);
    }

    public int freeSpots() {
        return 100 - spots.size();
    }

    public void sendEmail(String to, String text) {
        outbox.add("mail " + to + ": " + text);
    }

    public void sendSms(String to, String text) {
        outbox.add("sms " + to + ": " + text);
    }

    public void addReportLine(String line) {
        reportLines.add(line);
    }

    public String printReport() {
        return String.join("\n", reportLines);
    }
}
