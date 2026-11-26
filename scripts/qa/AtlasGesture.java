// Envia un gest amb dos dits des de l'usuari shell de l'emulador de proves.
import android.os.SystemClock;
import android.view.InputDevice;
import android.view.InputEvent;
import android.view.MotionEvent;
import java.lang.reflect.Method;

public class AtlasGesture {
  public static void main(String[] args) throws Exception {
    Class<?> manager = Class.forName("android.hardware.input.InputManagerGlobal");
    Object input = manager.getMethod("getInstance").invoke(null);
    Method inject = manager.getMethod("injectInputEvent", InputEvent.class, int.class);
    float centerX = Float.parseFloat(args[0]);
    float centerY = Float.parseFloat(args[1]);
    double rotation = Double.parseDouble(args[2]);
    double scale = Double.parseDouble(args[3]);
    MotionEvent.PointerProperties[] fingers = new MotionEvent.PointerProperties[2];
    MotionEvent.PointerCoords[] coordinates = new MotionEvent.PointerCoords[2];

    for (int index = 0; index < 2; index++) {
      fingers[index] = new MotionEvent.PointerProperties();
      fingers[index].id = index;
      fingers[index].toolType = MotionEvent.TOOL_TYPE_FINGER;
      coordinates[index] = new MotionEvent.PointerCoords();
      coordinates[index].pressure = 1;
      coordinates[index].size = 0.09f;
    }

    // Toca amb el primer dit, afegeix el segon i mou els dos al voltant del mateix punt.
    long start = SystemClock.uptimeMillis();
    for (int frame = 0; frame <= 23; frame++) {
      double progress = Math.max(0, Math.min(1, (frame - 1) / 20.0));
      double angle = Math.toRadians(rotation) * progress;
      double radius = 115 * (1 + (scale - 1) * progress);
      for (int index = 0; index < 2; index++) {
        int side = index == 0 ? -1 : 1;
        coordinates[index].x = centerX + side * (float) (Math.cos(angle) * radius);
        coordinates[index].y = centerY + side * (float) (Math.sin(angle) * radius);
      }
      int pointerCount = frame == 0 || frame == 23 ? 1 : 2;
      int action = switch (frame) {
        case 0 -> MotionEvent.ACTION_DOWN;
        case 1 -> MotionEvent.ACTION_POINTER_DOWN | (1 << MotionEvent.ACTION_POINTER_INDEX_SHIFT);
        case 22 -> MotionEvent.ACTION_POINTER_UP | (1 << MotionEvent.ACTION_POINTER_INDEX_SHIFT);
        case 23 -> MotionEvent.ACTION_UP;
        default -> MotionEvent.ACTION_MOVE;
      };
      MotionEvent event = MotionEvent.obtain(start, SystemClock.uptimeMillis(), action, pointerCount,
        fingers, coordinates, 0, 0, 1, 1, 0, 0, InputDevice.SOURCE_TOUCHSCREEN, 0);
      try {
        if (!(Boolean) inject.invoke(input, event, 2)) throw new IllegalStateException("Gest rebutjat");
      } finally {
        event.recycle();
      }
      Thread.sleep(20);
    }
  }
}
