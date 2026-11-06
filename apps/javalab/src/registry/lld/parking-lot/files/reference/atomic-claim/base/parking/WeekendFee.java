package parking;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.LocalDate;

/** A flat price on Saturdays and Sundays, the weekday strategy otherwise. */
public class WeekendFee implements FeeStrategy {
    private final FeeStrategy weekdays;
    private final long weekendFlat;
    private final Clock clock;

    public WeekendFee(FeeStrategy weekdays, long weekendFlat, Clock clock) {
        this.weekdays = weekdays;
        this.weekendFlat = weekendFlat;
        this.clock = clock;
    }

    @Override
    public long fee(Vehicle vehicle, Duration parked) {
        DayOfWeek day = LocalDate.now(clock).getDayOfWeek();
        boolean weekend = day == DayOfWeek.SATURDAY || day == DayOfWeek.SUNDAY;
        return weekend ? weekendFlat : weekdays.fee(vehicle, parked);
    }
}
