package com.store.clothing.common;

import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Font;
import java.awt.FontMetrics;
import java.awt.GradientPaint;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.geom.Path2D;
import java.awt.geom.RoundRectangle2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Locale;
import javax.imageio.ImageIO;

import com.store.clothing.config.BrandProperties;

import org.springframework.stereotype.Component;

/**
 * Generates the fallback studio art used when no demo photograph is available.
 *
 * <p>Brand copy is injected from {@link BrandProperties} so the placeholder follows a
 * rename of the storefront instead of hardcoding the current name.</p>
 */
@Component
public class PlaceholderImageFactory {

    private static final int WIDTH = 900;
    private static final int HEIGHT = 1200;

    private final BrandProperties brandProperties;

    public PlaceholderImageFactory(BrandProperties brandProperties) {
        this.brandProperties = brandProperties;
    }

    /** Deterministic factory for unit tests and non-Spring callers. */
    public static PlaceholderImageFactory withDefaults() {
        return new PlaceholderImageFactory(BrandProperties.defaults());
    }

    public byte[] lookbook(String name, String category, long priceVnd, String colorHex, String edition) {
        return render(name, category, priceVnd, colorHex, edition, true);
    }

    public byte[] garment(String name, String category, long priceVnd, String colorHex) {
        return render(name, category, priceVnd, colorHex, "TRY-ON GARMENT", false);
    }

    private byte[] render(String name, String category, long priceVnd, String colorHex,
                                 String edition, boolean showPrice) {
        BufferedImage image = new BufferedImage(WIDTH, HEIGHT, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = image.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
        g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);

        Color base = decode(colorHex, new Color(180, 176, 168));
        Color backdropTop = blend(new Color(246, 244, 240), base, 0.16);
        Color backdropBottom = blend(new Color(232, 228, 221), base, 0.24);
        g.setPaint(new GradientPaint(0, 0, backdropTop, 0, HEIGHT, backdropBottom));
        g.fillRect(0, 0, WIDTH, HEIGHT);

        g.setColor(new Color(255, 255, 255, 235));
        g.fill(new RoundRectangle2D.Double(60, 80, 780, 1040, 28, 28));
        g.setColor(new Color(214, 209, 201));
        g.setStroke(new BasicStroke(1.4f));
        g.draw(new RoundRectangle2D.Double(60, 80, 780, 1040, 28, 28));

        g.setColor(new Color(38, 38, 38));
        g.setFont(new Font("SansSerif", Font.PLAIN, 16));
        g.drawString(brandProperties.headerLabel(), 100, 135);
        g.setFont(new Font("SansSerif", Font.BOLD, 14));
        g.setColor(new Color(120, 120, 120));
        drawRight(g, edition.toUpperCase(Locale.ROOT));

        drawGarment(g, category, base);

        g.setColor(new Color(24, 24, 24));
        g.setFont(new Font("SansSerif", Font.BOLD, 34));
        drawCentered(g, truncate(name), 940);
        g.setColor(new Color(105, 105, 105));
        g.setFont(new Font("SansSerif", Font.PLAIN, 16));
        drawCentered(g, category.toUpperCase(Locale.ROOT), 975);
        if (showPrice) {
            g.setColor(new Color(24, 24, 24));
            g.setFont(new Font("SansSerif", Font.BOLD, 26));
            drawCentered(g, formatVnd(priceVnd), 1025);
        } else {
            g.setFont(new Font("SansSerif", Font.PLAIN, 14));
            g.setColor(new Color(115, 115, 115));
            drawCentered(g, "Flat garment reference for virtual try-on", 1025);
        }
        g.setFont(new Font("SansSerif", Font.PLAIN, 12));
        g.setColor(new Color(150, 150, 150));
        drawCentered(g, brandProperties.name() + " placeholder image  |  " + hex(base), 1075);

        g.dispose();
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            ImageIO.write(image, "png", out);
            return out.toByteArray();
        } catch (IOException ex) {
            throw new IllegalStateException("Could not render product image", ex);
        }
    }

    private static void drawGarment(Graphics2D g, String category, Color base) {
        String normalized = category == null ? "" : category.toLowerCase(Locale.ROOT);
        //noinspection ExtractMethodRecommender — the silhouette reads best as one drawing routine.
        Path2D shape = new Path2D.Double();
        if (normalized.contains("bottom")) {
            shape.moveTo(330, 280);
            shape.lineTo(570, 280);
            shape.lineTo(620, 720);
            shape.lineTo(500, 730);
            shape.lineTo(470, 430);
            shape.lineTo(430, 430);
            shape.lineTo(400, 730);
            shape.lineTo(280, 720);
        } else if (normalized.contains("outer")) {
            shape.moveTo(340, 270);
            shape.lineTo(430, 245);
            shape.lineTo(480, 320);
            shape.lineTo(530, 245);
            shape.lineTo(620, 270);
            shape.lineTo(690, 390);
            shape.lineTo(640, 470);
            shape.lineTo(585, 410);
            shape.lineTo(590, 790);
            shape.lineTo(310, 790);
            shape.lineTo(315, 410);
            shape.lineTo(260, 470);
            shape.lineTo(210, 390);
        } else if (normalized.contains("dress")) {
            shape.moveTo(360, 260);
            shape.lineTo(540, 260);
            shape.lineTo(580, 380);
            shape.lineTo(690, 760);
            shape.lineTo(380, 800);
            shape.lineTo(210, 760);
            shape.lineTo(320, 380);
        } else {
            shape.moveTo(350, 270);
            shape.lineTo(440, 240);
            shape.quadTo(480, 300, 520, 240);
            shape.lineTo(610, 270);
            shape.lineTo(700, 360);
            shape.lineTo(640, 440);
            shape.lineTo(570, 400);
            shape.lineTo(590, 780);
            shape.lineTo(310, 780);
            shape.lineTo(330, 400);
            shape.lineTo(260, 440);
            shape.lineTo(200, 360);
        }
        shape.closePath();

        g.setColor(blend(base, new Color(255, 255, 255), 0.10));
        g.fill(shape);
        g.setColor(new Color(70, 70, 70, 110));
        g.setStroke(new BasicStroke(2f));
        g.draw(shape);

        g.setColor(new Color(255, 255, 255, 45));
        g.fill(new RoundRectangle2D.Double(362, 300, 10, 420, 10, 10));

        g.setColor(new Color(55, 55, 55, 80));
        if (normalized.contains("outer")) {
            g.fill(new RoundRectangle2D.Double(478, 330, 2, 450, 1, 1));
            g.fill(new RoundRectangle2D.Double(390, 330, 2, 150, 1, 1));
            g.fill(new RoundRectangle2D.Double(568, 330, 2, 150, 1, 1));
            g.setColor(blend(base, new Color(0, 0, 0), 0.16));
            g.fill(new RoundRectangle2D.Double(310, 520, 280, 26, 6, 6));
            g.setColor(new Color(245, 245, 245, 190));
            g.fill(new RoundRectangle2D.Double(468, 524, 18, 18, 3, 3));
        } else if (normalized.contains("dress")) {
            g.fill(new RoundRectangle2D.Double(315, 430, 280, 2, 1, 1));
            for (int x = 340; x <= 620; x += 28) {
                g.fill(new RoundRectangle2D.Double(x, 460, 1, 320, 1, 1));
            }
        } else if (normalized.contains("bottom")) {
            g.fill(new RoundRectangle2D.Double(468, 330, 2, 440, 1, 1));
            g.fill(new RoundRectangle2D.Double(360, 400, 60, 2, 1, 1));
            g.fill(new RoundRectangle2D.Double(540, 400, 60, 2, 1, 1));
        } else {
            g.fill(new RoundRectangle2D.Double(470, 330, 220, 2, 1, 1));
            g.fill(new RoundRectangle2D.Double(330, 770, 300, 2, 1, 1));
        }
    }

    private static void drawCentered(Graphics2D g, String text, int baseline) {
        int centerX = WIDTH / 2;
        FontMetrics metrics = g.getFontMetrics();
        g.drawString(text, centerX - metrics.stringWidth(text) / 2, baseline);
    }

    private static void drawRight(Graphics2D g, String text) {
        int rightX = WIDTH - 100;
        int baseline = 135;
        FontMetrics metrics = g.getFontMetrics();
        g.drawString(text, rightX - metrics.stringWidth(text), baseline);
    }

    private static String truncate(String value) {
        int max = 32;
        if (value == null) {
            return "";
        }
        return value.length() <= max ? value : value.substring(0, max - 1) + ".";
    }

    private static String formatVnd(long value) {
        return String.format(Locale.US, "%,d", value).replace(',', '.') + " VND";
    }

    private static Color decode(String hex, Color fallback) {
        try {
            return Color.decode(hex);
        } catch (RuntimeException ex) {
            return fallback;
        }
    }

    private static Color blend(Color first, Color second, double secondWeight) {
        double firstWeight = 1.0 - secondWeight;
        return new Color(
                (int) Math.round(first.getRed() * firstWeight + second.getRed() * secondWeight),
                (int) Math.round(first.getGreen() * firstWeight + second.getGreen() * secondWeight),
                (int) Math.round(first.getBlue() * firstWeight + second.getBlue() * secondWeight)
        );
    }

    private static String hex(Color color) {
        return String.format("#%02X%02X%02X", color.getRed(), color.getGreen(), color.getBlue());
    }
}
