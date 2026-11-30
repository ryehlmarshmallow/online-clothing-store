package com.store.clothing.adapter.ai;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

import java.awt.AlphaComposite;
import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Font;
import java.awt.FontMetrics;
import java.awt.GradientPaint;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.geom.RoundRectangle2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Locale;
import javax.imageio.ImageIO;

@Service
@ConditionalOnProperty(name = "app.ai.provider", havingValue = "mock", matchIfMissing = true)
public class MockAiTryOnAdapter implements AiTryOnAdapter {

    private static final int WIDTH = 800;
    private static final int HEIGHT = 1000;
    // Round estimate of the Chapter 2 ~390 VND per-generation benchmark; stays inside the 1,000 VND/credit pack price.
    private static final int ESTIMATED_COST_VND = 400;

    /** Portrait frame inside the preview card. */
    private static final int PORTRAIT_X = 170;
    private static final int PORTRAIT_Y = 190;
    private static final int PORTRAIT_WIDTH = 460;
    private static final int PORTRAIT_HEIGHT = 600;

    /** Garment overlay drawn on top of the portrait. */
    private static final int GARMENT_X = 250;
    private static final int GARMENT_Y = 300;
    private static final int GARMENT_WIDTH = 300;
    private static final int GARMENT_HEIGHT = 360;

    @Override
    public String providerName() {
        return "mock-tryon-v1";
    }

    @Override
    public TryOnResult generate(TryOnRequest request) throws TryOnProviderException, TryOnTimeoutException {
        long started = System.currentTimeMillis();
        String filename = request.portraitFilename() == null
                ? ""
                : request.portraitFilename().toLowerCase(Locale.ROOT);
        if (filename.contains("timeout")) {
            throw new TryOnTimeoutException("The AI provider did not respond within the 45 second window");
        }
        if (filename.contains("fail")) {
            throw new TryOnProviderException("The AI provider rejected the portrait image");
        }
        try {
            Thread.sleep(300);
            BufferedImage portrait = decode(request.portraitBytes());
            if (portrait == null) {
                throw new TryOnProviderException("The uploaded portrait could not be read as an image");
            }
            BufferedImage garment = decode(request.garmentBytes());
            BufferedImage output = render(request, portrait, garment);
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            if (!ImageIO.write(output, "jpg", bytes)) {
                throw new IOException("No JPEG writer available");
            }
            int latency = (int) (System.currentTimeMillis() - started);
            return new TryOnResult(bytes.toByteArray(), "image/jpeg", providerName(), latency, ESTIMATED_COST_VND);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new TryOnTimeoutException("The preview generation was interrupted", ex);
        } catch (IOException ex) {
            throw new TryOnProviderException("Could not compose the try-on preview", ex);
        }
    }

    private BufferedImage decode(byte[] bytes) {
        if (bytes == null || bytes.length == 0) {
            return null;
        }
        try {
            return ImageIO.read(new ByteArrayInputStream(bytes));
        } catch (IOException ex) {
            // The caller rejects an unreadable portrait; an unreadable garment falls back to a placeholder.
            return null;
        }
    }

    private BufferedImage render(TryOnRequest request, BufferedImage portrait, BufferedImage garment) {
        BufferedImage canvas = new BufferedImage(WIDTH, HEIGHT, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = canvas.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
        g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);

        g.setPaint(new GradientPaint(0, 0, new Color(244, 241, 236), 0, HEIGHT, new Color(222, 218, 211)));
        g.fillRect(0, 0, WIDTH, HEIGHT);

        g.setColor(new Color(255, 255, 255, 235));
        g.fill(new RoundRectangle2D.Double(70, 120, 660, 760, 34, 34));
        g.setColor(new Color(212, 207, 199));
        g.setStroke(new BasicStroke(1f));
        g.draw(new RoundRectangle2D.Double(70, 120, 660, 760, 34, 34));

        if (portrait != null) {
            drawCover(g, portrait);
        } else {
            g.setColor(new Color(233, 230, 225));
            g.fill(new RoundRectangle2D.Double(PORTRAIT_X, PORTRAIT_Y, PORTRAIT_WIDTH, PORTRAIT_HEIGHT, 22, 22));
            g.setColor(new Color(90, 90, 90));
            g.setFont(new Font("SansSerif", Font.PLAIN, 18));
            g.drawString("Portrait preview", 340, 500);
        }

        if (garment != null) {
            g.setComposite(AlphaComposite.getInstance(AlphaComposite.SRC_OVER, 0.72f));
            drawContain(g, garment);
            g.setComposite(AlphaComposite.SrcOver);
        } else {
            g.setColor(parseColor(request.garmentColorHex()));
            g.setComposite(AlphaComposite.getInstance(AlphaComposite.SRC_OVER, 0.64f));
            g.fill(new RoundRectangle2D.Double(300, 330, 200, 250, 26, 26));
            g.setComposite(AlphaComposite.SrcOver);
        }

        g.setColor(new Color(23, 23, 23));
        g.setFont(new Font("SansSerif", Font.BOLD, 30));
        drawCentered(g, "VIRTUAL TRY-ON PREVIEW", 78);
        g.setFont(new Font("SansSerif", Font.PLAIN, 15));
        g.setColor(new Color(98, 98, 98));
        drawCentered(g, "Simulated composite for demonstration", 103);

        g.setColor(new Color(23, 23, 23));
        g.setFont(new Font("SansSerif", Font.BOLD, 22));
        drawCentered(g, safe(request.productName()), 840);
        g.setColor(new Color(105, 105, 105));
        g.setFont(new Font("SansSerif", Font.PLAIN, 13));
        drawCentered(g, "Generated by the mock AI adapter. No external model was called.", 872);
        g.setFont(new Font("SansSerif", Font.PLAIN, 12));
        drawCentered(g, "Input image retained for 24 hours. Output retained for 7 days.", 930);

        g.dispose();
        return canvas;
    }

    private void drawCover(Graphics2D g, BufferedImage image) {
        double scale = Math.max((double) PORTRAIT_WIDTH / image.getWidth(),
                (double) PORTRAIT_HEIGHT / image.getHeight());
        int drawWidth = (int) Math.ceil(image.getWidth() * scale);
        int drawHeight = (int) Math.ceil(image.getHeight() * scale);
        int drawX = PORTRAIT_X + (PORTRAIT_WIDTH - drawWidth) / 2;
        int drawY = PORTRAIT_Y + (PORTRAIT_HEIGHT - drawHeight) / 2;
        var oldClip = g.getClip();
        g.setClip(new RoundRectangle2D.Double(PORTRAIT_X, PORTRAIT_Y, PORTRAIT_WIDTH, PORTRAIT_HEIGHT, 20, 20));
        g.drawImage(image, drawX, drawY, drawWidth, drawHeight, null);
        g.setClip(oldClip);
    }

    private void drawContain(Graphics2D g, BufferedImage image) {
        double scale = Math.min((double) GARMENT_WIDTH / image.getWidth(),
                (double) GARMENT_HEIGHT / image.getHeight());
        int drawWidth = (int) Math.ceil(image.getWidth() * scale);
        int drawHeight = (int) Math.ceil(image.getHeight() * scale);
        g.drawImage(image,
                GARMENT_X + (GARMENT_WIDTH - drawWidth) / 2,
                GARMENT_Y + (GARMENT_HEIGHT - drawHeight) / 2,
                drawWidth, drawHeight, null);
    }

    private void drawCentered(Graphics2D g, String text, int baseline) {
        FontMetrics metrics = g.getFontMetrics();
        g.drawString(text, WIDTH / 2 - metrics.stringWidth(text) / 2, baseline);
    }

    private String safe(String value) {
        return value == null || value.isBlank() ? "Selected garment" : value;
    }

    private Color parseColor(String hex) {
        try {
            return Color.decode(hex == null || hex.isBlank() ? "#8A8A8A" : hex);
        } catch (NumberFormatException ex) {
            return new Color(138, 138, 138);
        }
    }
}
