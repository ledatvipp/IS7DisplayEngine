package io.ledat.is7display.tools;

import io.ledat.is7display.core.*;
import java.nio.file.*;
import java.util.*;

public final class DisplayCli {
 public static void main(String[] args) throws Exception {
  if(args.length<2){usage();System.exit(2);}
  switch(args[0].toLowerCase(Locale.ROOT)){
   case "validate" -> {var loaded=load(args[1]);System.out.printf("PASS %s bones=%d parts=%d archive=%s%n",loaded.model().id(),loaded.model().bones().size(),loaded.model().parts().size(),loaded.contentHash());}
   case "pack" -> {var model=new AssetLoader().loadModel(Path.of(args[1]));LdpetArchive.write(Path.of(args[2]),model,Map.of());System.out.println("WROTE "+args[2]);}
   case "inspect" -> {var loaded=LdpetArchive.read(Path.of(args[1]));System.out.printf("PASS %s entries=%s hash=%s%n",loaded.model().id(),loaded.entries().keySet(),loaded.contentHash());}
   default -> {usage();System.exit(2);}
  }
 }
 private static LdpetArchive.Loaded load(String path)throws Exception{Path p=Path.of(path);return p.toString().endsWith(".ldpet")?LdpetArchive.read(p):new LdpetArchive.Loaded(new AssetLoader().loadModel(p),Map.of(),"source-json");}
 private static void usage(){System.err.println("Usage: validate <model.json|asset.ldpet> | pack <model.json> <asset.ldpet> | inspect <asset.ldpet>");}
}
