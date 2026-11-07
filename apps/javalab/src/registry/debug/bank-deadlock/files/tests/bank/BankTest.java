package bank;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;

class BankTest {

    @Test
    void transferMovesMoney() {
        Bank bank = new Bank();
        Account a = new Account(1, 100);
        Account b = new Account(2, 0);
        bank.transfer(a, b, 30);
        assertEquals(70, a.balance());
        assertEquals(30, b.balance());
    }

    @Test
    void oppositeTransfersAtTheSameTimeFinish() throws InterruptedException {
        Bank bank = new Bank();
        Account a = new Account(1, 1_000_000);
        Account b = new Account(2, 1_000_000);
        CountDownLatch start = new CountDownLatch(1);
        CountDownLatch done = new CountDownLatch(2);
        Thread t1 = worker("pay-1", start, done, () -> bank.transfer(a, b, 1));
        Thread t2 = worker("pay-2", start, done, () -> bank.transfer(b, a, 1));
        t1.start();
        t2.start();
        start.countDown();
        assertTrue(done.await(5, TimeUnit.SECONDS), "transfers deadlocked");
        assertEquals(2_000_000, a.balance() + b.balance());
    }

    private static Thread worker(String name, CountDownLatch start, CountDownLatch done, Runnable r) {
        Thread t = new Thread(() -> {
            try {
                start.await();
                for (int i = 0; i < 200_000; i++) {
                    r.run();
                }
                done.countDown();
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }, name);
        t.setDaemon(true); // a deadlocked worker must not keep the test JVM alive
        return t;
    }
}
