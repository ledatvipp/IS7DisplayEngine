package io.ledat.is7display.tools;

import io.ledat.is7display.core.*;
import java.nio.file.*;

public final class DisplayCli {
 public static void main(String[] args) throws Exception {
  if(args.length<2 || !args[0].equalsIgnoreCase("validate")){System.err.println("Usage: validate <model.json>");System.exit(2);}
  var asset=new AssetLoader().loadModel(Path.of(args[1])); var compiled=new CompiledModel(asset);
  System.out.printf("PASS %s bones=%d parts=%d animations=%d%n",asset.id(),compiled.bones().size(),compiled.parts().size(),asset.animations().size());
 }
}
